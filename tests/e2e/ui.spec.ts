import { test, expect, devices, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test';
import { workerReady } from './helpers';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const visuals=resolve(__dirname,'../..','test-results','visuals-v3');

async function screenshot(page:Page,name:string,info:TestInfo) {
  const path=resolve(visuals,name+'.jpg');
  const body=await page.screenshot({path,type:'jpeg',quality:86,scale:'css',animations:'disabled'});
  await info.attach(name,{body,contentType:'image/jpeg'});
}
async function noHorizontalOverflow(page:Page) {
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+2),'layout has horizontal overflow').toBe(true);
}
async function reachable(locator:Locator,minSize=32) {
  await expect(locator).toBeVisible();
  await locator.scrollIntoViewIfNeeded();
  await expect(locator).toBeInViewport();
  const box=await locator.boundingBox();
  expect(box?.width??0,'control has no usable width').toBeGreaterThanOrEqual(minSize);
  expect(box?.height??0,'control has no usable height').toBeGreaterThanOrEqual(minSize);
}
async function choosePosition(player:Page,exerciseArrows:boolean) {
  const placements=player.locator('[data-testid^="placement-"]');
  for(let i=0;i<4;i++){
    if(await placements.count())break;
    await player.getByTestId('rotate-cw').click();
    await player.waitForTimeout(50);
  }
  await expect(placements.first()).toHaveCount(1);
  if(exerciseArrows){
    const next=player.locator('.spot-arrow').last();
    await reachable(next,40);
    await next.click();
    await expect(player.locator('[data-testid^="placement-"][aria-pressed="true"]')).toHaveCount(1);
  }
  // Prefer a compact real layout by selecting one of the visible legal moves nearest the starting tile.
  const ids=await placements.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-testid')||''));
  const distance=(id:string)=>{const m=id.match(/^placement-(-?\d+)-(-?\d+)$/); return m?Number(m[1])**2+Number(m[2])**2:Infinity;};
  ids.sort((a,b)=>distance(a)-distance(b));
  const choice=player.getByTestId(ids[0]);
  await reachable(choice,40);
  await choice.click();
  const confirm=player.getByTestId('confirm-tile');
  await reachable(confirm,44);
  await expect(confirm).toBeEnabled();
  await expect(choice).toHaveAttribute('aria-pressed','true');
}
async function boardCanvas(page:Page,minWidth:number,minHeight:number,three=false) {
  const surface=page.getByTestId('game-board');
  if(three)await expect(surface).toHaveAttribute('data-renderer','three',{timeout:20_000});
  const board=surface.locator('canvas');
  await expect(board).toBeVisible();
  await expect(board).toBeInViewport({ratio:three ? .92 : .65});
  const box=await board.boundingBox();
  expect(box?.width??0,'board is too narrow').toBeGreaterThanOrEqual(minWidth);
  expect(box?.height??0,'board is too short').toBeGreaterThanOrEqual(minHeight);
  return board;
}
async function cameraCheck(page:Page,board:Locator,info:TestInfo) {
  const surface=page.getByTestId('game-board');
  const initialYaw=Number(await surface.getAttribute('data-camera-yaw'));
  const initialZoom=Number(await surface.getAttribute('data-camera-zoom'));
  expect(Number.isFinite(initialYaw)&&Number.isFinite(initialZoom)&&initialZoom>0).toBe(true);
  const first=await board.screenshot({type:'jpeg',quality:70,scale:'css'});
  const orbit=page.getByTestId('board-orbit-right');
  await reachable(orbit); await orbit.click(); await page.waitForTimeout(550);
  await expect.poll(async()=>Number(await surface.getAttribute('data-camera-yaw'))).toBeCloseTo(initialYaw+45,1);
  const turned=await board.screenshot({type:'jpeg',quality:70,scale:'css'});
  expect(turned.equals(first),'orbit control must produce a visible board change').toBe(false);
  await screenshot(page,'host-board-orbit',info);
  const zoom=page.getByTestId('board-zoom-in');
  await reachable(zoom); await zoom.click(); await page.waitForTimeout(550);
  await expect.poll(async()=>Number(await surface.getAttribute('data-camera-zoom'))).toBeGreaterThan(initialZoom);
  const zoomed=await board.screenshot({type:'jpeg',quality:70,scale:'css'});
  expect(zoomed.equals(turned),'zoom control must produce a visible board change').toBe(false);
  await screenshot(page,'host-board-zoom',info);
  // Drag the actual canvas to pan the view, then verify the visible board moves.
  const box=await board.boundingBox();
  if(!box)throw new Error('board has no pointer surface');
  await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.5+80,box.y+box.height*.5-40,{steps:10});
  await page.mouse.up(); await page.waitForTimeout(550);
  const panned=await board.screenshot({type:'jpeg',quality:70,scale:'css'});
  expect(panned.equals(zoomed),'drag must visibly pan the tabletop').toBe(false);
  await reachable(page.getByTestId('board-zoom-out')); await page.getByTestId('board-zoom-out').click();
  await reachable(page.getByTestId('board-orbit-left')); await page.getByTestId('board-orbit-left').click();
  const fit=page.getByTestId('board-fit'); await reachable(fit); await fit.click(); await page.waitForTimeout(550);
  await expect.poll(async()=>Number(await surface.getAttribute('data-camera-yaw'))).toBeCloseTo(initialYaw,1);
  await expect.poll(async()=>Number(await surface.getAttribute('data-camera-zoom'))).toBeCloseTo(1,2);
  await noHorizontalOverflow(page);
  await expect(board).toBeInViewport({ratio:.92});
}

test('isometric HD TV and two mobile controllers: camera, textures, tiles, meeples and reconnect',async({browser,page,request},testInfo)=>{
  await workerReady(request);
  await mkdir(visuals,{recursive:true});
  await page.setViewportSize({width:1280,height:720});
  const started=Date.now();
  const errors:string[]=[];
  let mobileBox:Awaited<ReturnType<Locator['boundingBox']>>=null;
  page.on('pageerror',error=>errors.push('host: '+error.message));
  const loadedTextures=new Set<string>();
  page.on('response',response=>{
    const texture=response.url().match(/terrain-(grass|road|roof|stone)(?:[-.?]|\.webp)/);
    if(texture&&response.ok()&&(response.headers()['content-type']||'').startsWith('image/'))loadedTextures.add(texture[1]);
  });
  await page.goto('/games/');
  await expect(page.getByTestId('create-room')).toBeInViewport();
  await noHorizontalOverflow(page);
  await expect(page.locator('.scenery.live canvas')).toBeVisible({timeout:20_000});
  await screenshot(page,'host-home',testInfo);
  await page.getByTestId('create-room').click();
  await page.getByTestId('host-create-submit').click();
  const code=page.getByTestId('room-code');
  await expect(code).toHaveText(/^[A-Z0-9]{4}$/);
  await expect(code).toBeInViewport();
  const roomCode=(await code.innerText()).trim();
  const mobile:BrowserContext[]=[];
  const names=['Lena','Max'];
  try {
    for(const [nickname,color] of [[names[0],'red'],[names[1],'blue']]){
      const controller=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},baseURL:'http://localhost:5173'});
      mobile.push(controller);
      const phone=await controller.newPage();
      phone.on('request',request=>{
        const path=new URL(request.url()).pathname;
        if(request.resourceType()==='script'&&/\/(Valley|ThreeBoard|ThreeScene|three)([.-].*)?\.[jt]sx?$/i.test(path)){
          errors.push(nickname+' loaded desktop renderer '+path);
        }
      });
      phone.on('pageerror',error=>errors.push(nickname+': '+error.message));
      await phone.goto('/games/');
      await phone.getByTestId('join-room').click();
      await phone.getByTestId('join-code').fill(roomCode);
      await phone.getByTestId('nickname').fill(nickname);
      await phone.getByTestId('color-'+color).click();
      await reachable(phone.getByTestId('join-submit'),40);
      await phone.getByTestId('join-submit').click();
      const ready=phone.getByTestId('turn-ready');
      await reachable(ready,40);
      await ready.click();
      await noHorizontalOverflow(phone);
    }
    await expect(page.getByTestId('room-player')).toHaveCount(2);
    await expect(page.getByTestId('game-start')).toBeInViewport();
    await expect(page.getByTestId('game-start')).toBeEnabled();
    await noHorizontalOverflow(page);
    await screenshot(page,'host-lobby',testInfo);
    await page.getByTestId('game-start').click();
    await expect(page.getByTestId('game-status')).toBeVisible();
    await expect(page.getByTestId('current-player')).toBeInViewport();
    await boardCanvas(page,730,420,true);
    await expect.poll(()=>loadedTextures.size,{timeout:20_000}).toBeGreaterThanOrEqual(4);
    await expect(page.getByTestId('game-board')).toHaveAttribute('data-textures','ready');
    await expect(page.getByTestId('game-board')).toHaveAttribute('data-tile-count','1');
    await noHorizontalOverflow(page);
    const phones=mobile.map(c=>c.pages()[0]);
    for(const phone of phones){
      await expect(phone.getByTestId('personal-score')).toBeVisible();
      await noHorizontalOverflow(phone);
    }
    const current=page.getByTestId('current-player');
    await expect(current).toHaveText(/^(Lena|Max)$/);
    const inactive=phones[names.indexOf((await current.innerText()).trim())===0?1:0];
    await expect(inactive.getByTestId('game-board')).toHaveCount(0);
    await inactive.locator('.controller-map-toggle').click();
    await boardCanvas(inactive,280,130);
    await inactive.locator('.controller-map-toggle').click();
    await expect(inactive.getByTestId('game-board')).toHaveCount(0);
    for(let turn=0;turn<8;turn++){
      await expect(current).toHaveText(/^(Lena|Max)$/);
      const nickname=(await current.innerText()).trim();
      const player=phones[names.indexOf(nickname)];
      const confirm=player.getByTestId('confirm-tile');
      await expect(confirm).toBeVisible();
      const phoneBoard=await boardCanvas(player,280,130);
      if(turn===0)mobileBox=await phoneBoard.boundingBox();
      await expect(confirm).toBeDisabled();
      const rotate=player.getByTestId('rotate-cw');
      await reachable(rotate,44);
      await rotate.click();
      await choosePosition(player,turn===0);
      if(turn===0){
        await noHorizontalOverflow(player);
        await screenshot(player,'phone-active-turn',testInfo);
      }
      await confirm.click();
      const skip=player.getByTestId('skip-meeple');
      // The server may finish immediately when there is no legal meeple.
      await expect.poll(async()=>await skip.isVisible()||(await current.innerText()).trim()!==nickname).toBe(true);
      const canChooseMeeple=await skip.isVisible();
      if(canChooseMeeple)await reachable(skip,44);
      if(turn===0){
        expect(canChooseMeeple).toBe(true);
        const feature=player.locator('[data-testid^="meeple-feature-"], .feature-list button').first();
        await reachable(feature,40);
        await feature.click();
        const place=player.getByTestId('confirm-meeple');
        await reachable(place,44); await expect(place).toBeEnabled();
        await screenshot(player,'phone-meeple',testInfo);
        await place.click();
      }else if(canChooseMeeple) await skip.click();
      await expect(player.getByTestId('end-turn')).toHaveCount(0);
      await expect(current).toHaveText(names[1-names.indexOf(nickname)]);
      await expect(phones[1-names.indexOf(nickname)].getByTestId("confirm-tile")).toBeVisible();
      await noHorizontalOverflow(player); await noHorizontalOverflow(page);
    }
    const hostBoard=await boardCanvas(page,730,420,true);
    await expect(page.getByTestId('game-board')).toHaveAttribute('data-tile-count','9');
    await expect.poll(async()=>Number(await page.getByTestId('game-board').getAttribute('data-miniatures'))).toBeGreaterThan(0);
    const hostBox=await hostBoard.boundingBox();
    await page.waitForTimeout(550);
    await screenshot(page,'host-board',testInfo);
    await cameraCheck(page,hostBoard,testInfo);
    const active=phones[names.indexOf((await current.innerText()).trim())];
    const score=await active.getByTestId('personal-score').innerText();
    await active.reload();
    await expect(active.getByTestId('personal-score')).toHaveText(score);
    await expect(active.getByTestId('nickname')).toHaveCount(0);
    await expect(active.getByTestId('confirm-tile')).toBeVisible();
    await boardCanvas(active,280,130);
    await noHorizontalOverflow(active);
    await active.setViewportSize({width:320,height:680});
    await noHorizontalOverflow(active);
    await reachable(active.getByTestId('rotate-cw'),44);
    await reachable(active.getByTestId('confirm-tile'),44);
    expect(errors).toEqual([]);
    const verification={elapsedMs:Date.now()-started,hostViewport:{width:1280,height:720},hostBoardBounds:hostBox,mobileViewport:{width:390,height:844},mobileBoardBounds:mobileBox,narrowViewport:{width:320,height:680},textures:[...loadedTextures].sort(),completedTurns:8,tiles:Number(await page.getByTestId('game-board').getAttribute('data-tile-count')),miniatures:Number(await page.getByTestId('game-board').getAttribute('data-miniatures')),renderer:await page.getByTestId('game-board').getAttribute('data-renderer')};
    const report=JSON.stringify(verification,null,2);
    await writeFile(resolve(visuals,'verification.json'),report);
    await testInfo.attach('local-ui-verification',{body:report,contentType:'application/json'});
    console.log(report);
  }finally{await Promise.all(mobile.map(c=>c.close()));}
});

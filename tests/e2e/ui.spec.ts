import { test, expect, devices, type BrowserContext, type Locator, type Page, type TestInfo } from '@playwright/test';
import { workerReady } from './helpers';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const visuals=resolve(__dirname,'../..','test-results','visuals-v2');

async function screenshot(page:Page,name:string,info:TestInfo) {
  const path=resolve(visuals,name+'.jpg');
  const body=await page.screenshot({path,type:'jpeg',quality:85,scale:'css',animations:'disabled'});
  await info.attach(name,{body,contentType:'image/jpeg'});
}
async function noHorizontalOverflow(page:Page) {
  const fit=await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+2);
  expect(fit,'layout has horizontal overflow').toBe(true);
}
async function reachable(locator:Locator) {
  await expect(locator).toBeVisible();
  await locator.scrollIntoViewIfNeeded();
  await expect(locator).toBeInViewport();
  const box=await locator.boundingBox();
  expect(box?.width??0,'control has no usable width').toBeGreaterThanOrEqual(32);
  expect(box?.height??0,'control has no usable height').toBeGreaterThanOrEqual(32);
}
async function choosePosition(player:Page) {
  const placements=player.locator('[data-testid^="placement-"]');
  for(let i=0;i<4;i++){
    if(await placements.count())break;
    await player.getByTestId('rotate-cw').click();
    // React updates available cells immediately after rotation.
    await player.waitForTimeout(50);
  }
  await expect(placements.first()).toHaveCount(1);
  const details=player.locator('details').filter({has:placements.first()});
  if(await details.count()&&!await placements.first().isVisible())await details.locator('summary').click();
  await reachable(placements.first());
  await placements.first().click();
  await reachable(player.getByTestId('confirm-tile'));
  await expect(player.getByTestId('confirm-tile')).toBeEnabled();
}
async function boardCanvas(page:Page,minWidth:number,minHeight:number) {
  const board=page.getByTestId('game-board').locator('canvas');
  await expect(board).toBeVisible();
  await expect(board).toBeInViewport();
  const box=await board.boundingBox();
  expect(box?.width??0,'board is too narrow').toBeGreaterThanOrEqual(minWidth);
  expect(box?.height??0,'board is too short').toBeGreaterThanOrEqual(minHeight);
  return board;
}

test('HD TV and two mobile controllers: rotate, place, meeple, skip and reconnect',async({browser,page,request},testInfo)=>{
  await workerReady(request);
  await mkdir(visuals,{recursive:true});
  await page.setViewportSize({width:1280,height:720});
  await page.goto('/');
  await expect(page.getByTestId('create-room')).toBeInViewport();
  await noHorizontalOverflow(page);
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
      await phone.goto('/');
      await phone.getByTestId('join-room').click();
      await phone.getByTestId('join-code').fill(roomCode);
      await phone.getByTestId('nickname').fill(nickname);
      await phone.getByTestId('color-'+color).click();
      await reachable(phone.getByTestId('join-submit'));
      await phone.getByTestId('join-submit').click();
      const ready=phone.getByTestId('turn-ready');
      await reachable(ready);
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
    await boardCanvas(page,600,350);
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
    for(let turn=0;turn<4;turn++){
      await expect(current).toHaveText(/^(Lena|Max)$/);
      const nickname=(await current.innerText()).trim();
      const player=phones[names.indexOf(nickname)];
      const confirm=player.getByTestId('confirm-tile');
      await expect(confirm).toBeVisible();
      await boardCanvas(player,280,130);
      await expect(confirm).toBeDisabled();
      const rotate=player.getByTestId('rotate-cw');
      await reachable(rotate);
      await rotate.click(); // exercise rotation even when the initial orientation fits
      await choosePosition(player);
      if(turn===0){
        await noHorizontalOverflow(player);
        await screenshot(player,'phone-active-turn',testInfo);
      }
      await confirm.click();
      const skip=player.getByTestId('skip-meeple');
      await reachable(skip);
      if(turn===0){
        const feature=player.locator('[data-testid^="meeple-feature-"], .feature-list button').first();
        await reachable(feature);
        await feature.click();
        const place=player.getByTestId('confirm-meeple');
        await reachable(place);
        await expect(place).toBeEnabled();
        await screenshot(player,'phone-meeple',testInfo);
        await place.click();
      }else await skip.click();
      const end=player.getByTestId('end-turn');
      await reachable(end);
      await end.click();
      await expect(current).not.toHaveText(nickname);
      await noHorizontalOverflow(player);
      await noHorizontalOverflow(page);
    }
    await boardCanvas(page,600,350);
    await page.waitForTimeout(400); // let the Pixi camera settle before capture
    await screenshot(page,'host-board',testInfo);
    const active=phones[names.indexOf((await current.innerText()).trim())];
    const score=await active.getByTestId('personal-score').innerText();
    await active.reload();
    await expect(active.getByTestId('personal-score')).toHaveText(score);
    await expect(active.getByTestId('nickname')).toHaveCount(0);
    await expect(active.getByTestId('confirm-tile')).toBeVisible();
    await boardCanvas(active,280,130);
    await noHorizontalOverflow(active);
  }finally{await Promise.all(mobile.map(c=>c.close()));}
});

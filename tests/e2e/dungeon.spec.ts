import {test,expect,devices} from '@playwright/test';
import {workerReady} from './helpers';
test('card RPG joins two phones, hides hands, and runs a real combat',async({browser,page,request})=>{
 await workerReady(request);
 await page.goto('/#/host');await page.getByTestId('choose-loot-betrayal').click();
 await expect(page.getByTestId('choose-loot-betrayal')).toHaveAttribute('aria-pressed','true');await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText();const contexts=await Promise.all([browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'}),browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'})]);
 try{
 const phones=await Promise.all(contexts.map(c=>c.newPage()));
 for(let i=0;i<2;i++){const p=phones[i];await p.goto('http://localhost:5173/#/join?code='+code);await p.getByTestId('nickname').fill(i?'Second':'First');await p.getByTestId(i?'color-blue':'color-red').click();await p.getByTestId('join-submit').click();await expect(p.getByTestId('room-code')).toHaveText(code);}
 await phones[0].setViewportSize({width:320,height:640});
 await expect(page.getByTestId('room-player')).toHaveCount(2);
 await page.getByTestId('settings-short').click();
 await page.getByTestId('game-start').click();
 await expect(page.locator('.dungeon-arena')).toBeVisible();await expect(page.getByTestId('dungeon-catalog')).toContainText('168');await expect(page.locator('.loot-card')).toHaveCount(0);
 for(const p of phones){await expect(p.locator('.loot-card')).toHaveCount(3);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true)}
  for(const p of phones){
  const art=p.locator('.loot-card img[data-card-art^="hand-"]');await expect(art).toHaveCount(3);
  await expect.poll(()=>art.evaluateAll(nodes=>nodes.every(n=>(n as HTMLImageElement).complete&&(n as HTMLImageElement).naturalWidth>0))).toBe(true);
  expect(new Set(await art.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src')))).size).toBe(3);
 }
 const a=await phones[0].locator('.loot-card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-testid'))),b=await phones[1].locator('.loot-card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-testid')));expect(a.some(id=>b.includes(id))).toBe(false);
 const special=phones[0].locator('.loot-card').filter({has:phones[0].locator('.loot-effect-tag')}).first();
 const own=(await special.count())?special:phones[0].locator('.loot-card').first();
 await own.click();await expect(phones[0].getByTestId('dungeon-card-dialog')).toBeVisible();
 await expect(phones[0].getByTestId('dungeon-card-dialog').locator('.dungeon-illustration')).toBeVisible();
 await expect(phones[0].getByTestId('dungeon-card-dialog').locator('.loot-description')).not.toBeEmpty();
 if(await own.locator('.loot-effect-tag').count()){await expect(phones[0].getByTestId('dungeon-card-dialog').locator('.loot-effect-tag')).toBeVisible();const title=await own.locator('.loot-effect-tag').getAttribute('title');if(title)await expect(phones[0].getByTestId('dungeon-card-dialog').locator('.loot-description')).toContainText(title);}
 await phones[0].screenshot({path:'test-results/dungeon-card-detail.jpg',type:'jpeg',quality:90});
 await phones[0].getByTestId('dungeon-close-card').click();await expect(phones[0].locator('.loot-card')).toHaveCount(3);
 let battle=false;
 async function handleDoorEvent(p:typeof page,q:typeof page){
  const safe=p.getByTestId('dungeon-choice-safe'),pass=q.getByTestId('dungeon-pass'),open=q.getByTestId('dungeon-open');
  await expect.poll(async()=>Number(await safe.isVisible())+Number(await pass.isVisible())+Number(await open.isVisible())).toBeGreaterThan(0);
  if(await safe.isVisible()){
   await expect(safe).toBeEnabled();
   const rival=q.getByTestId('dungeon-choice-safe');if(await rival.count())await expect(rival).toBeDisabled();
   await expect(p.getByTestId('dungeon-choice-risk')).toBeVisible();
   expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
   await p.screenshot({path:'test-results/dungeon-encounter-phone.jpg',type:'jpeg',quality:90});
   await safe.click();await expect(open).toBeVisible();return true;
  }
  return false;
 }
 for(let n=0;n<30&&!battle;n++){const active=(await page.getByTestId('current-player').innerText())==='First'?0:1;await phones[active].getByTestId('dungeon-open').click();if(await handleDoorEvent(phones[active],phones[1-active]))continue;if(await phones[1-active].getByTestId('dungeon-pass').count()){battle=true;for(const player of [phones[active],phones[1-active]]){const hand=player.locator('.dungeon-hand');await expect(hand).toBeVisible();const layout=await player.evaluate(()=>{const h=document.querySelector('.dungeon-hand')!.getBoundingClientRect(),a=document.querySelector('.phone-action')!.getBoundingClientRect();return {height:h.height,bottom:h.bottom,footer:a.top}});expect(layout.height).toBeGreaterThan(85);expect(layout.bottom).toBeLessThanOrEqual(layout.footer+2)}const ability=page.getByTestId('dungeon-monster-ability');if(await ability.count()){await expect(phones[active].getByTestId('dungeon-monster-ability')).toBeVisible();await expect(ability).not.toBeEmpty();}const monster=page.locator('.monster-piece img[data-card-art^=monster-]');await expect(monster).toBeVisible();await expect.poll(()=>monster.evaluate(n=>(n as HTMLImageElement).complete&&(n as HTMLImageElement).naturalWidth>0)).toBe(true);await expect(phones[active].locator('.phone-battle img[data-card-art^=monster-]')).toHaveAttribute('src',(await monster.getAttribute('src'))!);await page.waitForTimeout(450);await page.screenshot({path:'test-results/dungeon-host.jpg',type:'jpeg'});await phones[1-active].screenshot({path:'test-results/dungeon-phone.jpg',type:'jpeg'});const playable=phones[1-active].locator('.loot-card[data-playable=true]').first();if(await playable.count()){await playable.click();await expect(phones[1-active].getByTestId('dungeon-play-card')).toBeEnabled();await phones[1-active].getByTestId('dungeon-play-card').click();await expect(phones[1-active].getByTestId('dungeon-card-dialog')).toHaveCount(0)}else{await phones[1-active].getByTestId('dungeon-pass').click();}await phones[active].getByTestId('dungeon-fight').click();await expect(phones[1-active].getByTestId('dungeon-open')).toBeVisible();}}
 expect(battle).toBe(true);
 // Finish the same room through the controls. Both players equip gear, help each
 // other when possible and retreat from losing fights instead of losing levels.
 const victory=page.locator('.dungeon-victory > h2');
 async function playCard(p:typeof page,kind:string){
  const card=p.locator('.loot-card.'+kind+'[data-playable=true]').first();
  if(!await card.isVisible())return false;
  const id=await card.getAttribute('data-testid');
  await card.click();
  await p.getByTestId('dungeon-play-card').click();
  await expect(p.getByTestId(id!)).toHaveCount(0);
  return true;
 }
 for(let turn=0;turn<60;turn++){
  const active=(await page.getByTestId('current-player').innerText())==='First'?0:1;
  const p=phones[active],q=phones[1-active];
  await expect(p.getByTestId('dungeon-open')).toBeEnabled();
  while(await playCard(p,'gear')){}
  await p.getByTestId('dungeon-open').click();
  const pass=q.getByTestId('dungeon-pass'),open=q.getByTestId('dungeon-open');
  if(await handleDoorEvent(p,q))continue;
  await expect(pass.or(open)).toBeVisible();
  if(await pass.isVisible()){
   if(!await playCard(q,'aid'))await pass.click();
   const fight=p.getByTestId('dungeon-fight');
   await expect(fight).toBeEnabled();
   const winning=p.locator('.battle-actions[data-winning=true]');
   while(!await winning.isVisible()&&await playCard(p,'boost')){}
   await (await winning.isVisible()?fight:p.getByTestId('dungeon-retreat')).click();
   await expect(open.or(q.locator('.dungeon-victory'))).toBeVisible();
   if(await q.locator('.dungeon-victory').isVisible())break;
  }
  await expect(page.getByTestId('current-player')).toHaveText(active?'First':'Second');
 }
 await expect(victory).toHaveText(/^(First|Second)$/);
 for(const p of phones)await expect(p.locator('.dungeon-victory > h2')).toHaveText(await victory.innerText());
 await page.screenshot({path:'test-results/dungeon-finish.jpg',type:'jpeg',quality:90,animations:'disabled'});
 }finally{await Promise.all(contexts.map(c=>c.close()))}
});

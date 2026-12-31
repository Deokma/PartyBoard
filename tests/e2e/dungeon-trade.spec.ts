import {test,expect,devices,type Page} from '@playwright/test';
import {ORIGIN,workerReady} from './helpers';
test('three phones negotiate a public same-slot exchange, reconnect, accept, decline and expire on opening',async({browser,page,request},testInfo)=>{
 await workerReady(request);await page.goto('/#/host?game=loot-betrayal');await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText(),names=['Trader A','Trader B','Trader C'],colors=['red','blue','green'];
 const contexts=await Promise.all(names.map(()=>browser.newContext({...devices['iPhone 13'],viewport:{width:320,height:640},deviceScaleFactor:1})));
 try{
  const phones=await Promise.all(contexts.map(c=>c.newPage()));
  for(const [i,p] of phones.entries()){await p.goto(ORIGIN+'/#/join?code='+code);await p.getByTestId('nickname').fill(names[i]);await p.getByTestId('color-'+colors[i]).click();await p.getByTestId('join-submit').click();await expect(p.getByTestId('room-code')).toHaveText(code)}
  await expect(page.getByTestId('room-player')).toHaveCount(3);await page.getByTestId('game-start').click();
  async function current(){return phones[names.indexOf(await page.getByTestId('current-player').innerText())]}
  async function playGear(p:Page){while(await p.locator('.loot-card.gear[data-playable=true]').count()){const c=p.locator('.loot-card.gear[data-playable=true]').first(),id=await c.getAttribute('data-testid');await c.click();await p.getByTestId('dungeon-play-card').click();await expect(p.getByTestId(id!)).toHaveCount(0)}}
  async function endTurn(p:Page){
   await p.getByTestId('dungeon-open').click();await expect(p.getByTestId('dungeon-open')).toHaveCount(0);
   // Every subsequent turn uses actual phone controls: choose safe, pass and resolve.
   for(let i=0;i<5;i++){
    await expect.poll(async()=>{const player=await current();return Number(await player.getByTestId('dungeon-pass').isVisible())+Number(await player.getByTestId('dungeon-choice-safe').isVisible())+Number(await player.getByTestId('dungeon-fight').isVisible())+Number(await player.getByTestId('dungeon-open').isVisible())}).toBeGreaterThan(0);const player=await current();
    if(await player.getByTestId('dungeon-pass').isVisible()){await player.getByTestId('dungeon-pass').click();await expect(player.getByTestId('dungeon-pass')).toHaveCount(0);continue}
    if(await player.getByTestId('dungeon-choice-safe').isVisible()){await player.getByTestId('dungeon-choice-safe').click();await expect(player.getByTestId('dungeon-choice-safe')).toHaveCount(0);continue}
    if(await player.getByTestId('dungeon-fight').isVisible()){await (await player.locator('.battle-actions[data-winning=true]').isVisible()?player.getByTestId('dungeon-fight'):player.getByTestId('dungeon-retreat')).click();await expect(player.getByTestId('dungeon-fight')).toHaveCount(0);continue}
    if(await player.getByTestId('dungeon-open').isVisible())return;
   }
   throw Error('Turn did not resolve');
  }
  let trader:Page|undefined;
  for(let turn=0;turn<35;turn++){
   const p=await current();await expect(p.getByTestId('dungeon-open')).toBeEnabled();await playGear(p);
   if(await p.getByTestId('dungeon-trade-toggle').isVisible()){trader=p;break}
   await endTurn(p);
  }
  if(!trader)throw Error('No matching equipped slots occurred');
  const p=trader;
  async function propose(){
   await p.getByTestId('dungeon-trade-toggle').click();
   const pair=p.locator('.gear-trade-create .gear-trade-item');await expect(pair).toHaveCount(2);
   const ids=await pair.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-card-id')!));
   await expect(pair.locator('img')).toHaveCount(2);
   await expect(pair.first()).toContainText('Сила');
   expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
   await p.getByTestId('dungeon-trade-offer').click();
   await expect(page.getByTestId('dungeon-gear-offer')).toBeVisible();
   await expect(p.getByTestId('dungeon-trade-cancel')).toBeVisible();
   await expect.poll(async()=>{let n=0;for(const q of phones)if(await q.getByTestId('dungeon-trade-accept').isVisible())n++;return n}).toBe(1);
   const receiver=(await Promise.all(phones.map(async q=>({q,yes:await q.getByTestId('dungeon-trade-accept').isVisible()})))).find(x=>x.yes)!.q;
   return {ids,receiver};
  }
  let offer=await propose();
  const observer=phones.find(q=>q!==p&&q!==offer.receiver)!;await expect(observer.getByTestId('dungeon-trade-accept')).toHaveCount(0);
  await offer.receiver.reload();await expect(offer.receiver.getByTestId('dungeon-trade-accept')).toBeVisible();
  expect(await offer.receiver.locator('.gear-trade-item').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-card-id')))).toEqual(offer.ids);
  await expect(offer.receiver.getByTestId('dungeon-trade-accept')).toBeInViewport();
  await expect(offer.receiver.getByTestId('dungeon-trade-decline')).toBeInViewport();
  await offer.receiver.getByTestId('dungeon-gear-offer').screenshot({path:testInfo.outputPath('dungeon-trade-receiver.jpg'),type:'jpeg',quality:90});
  await page.screenshot({path:testInfo.outputPath('dungeon-trade-tv.jpg'),type:'jpeg',quality:90});
  await offer.receiver.getByTestId('dungeon-trade-accept').click();await expect(page.getByTestId('dungeon-gear-offer')).toHaveCount(0);
  await expect(p.locator('[data-equipped-card-id="'+offer.ids[1]+'"]')).toBeVisible();
  await expect(offer.receiver.locator('[data-equipped-card-id="'+offer.ids[0]+'"]')).toBeVisible();
  await expect(page.locator('.dungeon-log-entry').first()).toContainText('Обмен состоялся');
  await expect(p.getByTestId('dungeon-open')).toBeEnabled();
  offer=await propose();await offer.receiver.getByTestId('dungeon-trade-decline').click();await expect(page.getByTestId('dungeon-gear-offer')).toHaveCount(0);
  offer=await propose();await p.getByTestId('dungeon-open').click();await expect(page.getByTestId('dungeon-gear-offer')).toHaveCount(0);await expect(offer.receiver.getByTestId('dungeon-trade-accept')).toHaveCount(0);
 }finally{for(const c of contexts)await c.close()}
});

import {test,expect,devices} from '@playwright/test';
import {workerReady} from './helpers';
const resources=['wood','clay','grain','wool','ore'] as const;
test('island snake setup, shared rendered map, private resources and peer trade',async({page,browser,request})=>{
 await workerReady(request);await page.goto('/#/host?game=island-traders');await expect(page.getByTestId('choose-island-traders')).toHaveAttribute('aria-pressed','true');await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText();const contexts=await Promise.all([browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'}),browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium',viewport:{width:320,height:680}})]);
 try{const phones=await Promise.all(contexts.map(c=>c.newPage()));for(let i=0;i<2;i++){const p=phones[i];await p.goto('http://localhost:5173/#/join?code='+code);await p.getByTestId('nickname').fill(i?'B':'A');await p.getByTestId(i?'color-blue':'color-red').click();await p.getByTestId('join-submit').click();await expect(p.getByTestId('room-code')).toHaveText(code)}
 await expect(page.getByTestId('room-player')).toHaveCount(2);await page.getByTestId('settings-short').click();await page.getByTestId('game-start').click();await expect(page.getByTestId('island-board')).toBeVisible();
 await expect(phones[0].getByTestId('island-position-0')).toBeVisible();await expect(phones[1].getByTestId('island-position-0')).toHaveCount(0);
 expect(await phones[0].evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 await phones[0].getByTestId('island-position-0').click();
 await expect(phones[0].getByTestId('island-selection-details')).toBeVisible();
 await phones[0].getByRole('button',{name:'Следующая позиция'}).click();
 await expect(phones[0].getByTestId('island-position-1')).toHaveAttribute('aria-pressed','true');
 await phones[0].getByTestId('island-position-0').click();
 await phones[0].screenshot({path:'test-results/island-setup-phone.jpg',quality:90,type:'jpeg'});
 for(let i=0;i<8;i++){const active=(await page.getByTestId('current-player').innerText())==='A'?0:1;const p=phones[active];await p.getByTestId('island-position-0').click();if(i===2){await expect(p.getByTestId('island-selection-details')).toBeVisible();expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:'test-results/island-320-phone.jpg',quality:90,type:'jpeg'})}await p.getByTestId('island-confirm-position').click();await page.waitForTimeout(230)}
 await expect(phones[0].getByTestId('island-roll')).toBeVisible();
 expect(await phones[1].evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 await expect(page.locator('.island-legend')).toBeInViewport();
 await page.screenshot({path:'test-results/island-host.jpg',quality:90,type:'jpeg'});
 async function counts(i:number){const arr=await Promise.all(resources.map(r=>phones[i].getByTestId('island-resource-'+r).locator('b').innerText()));return arr.map(Number)}
 let traded=false;
 for(let round=0;round<12&&!traded;round++){
  const a=(await page.getByTestId('current-player').innerText())==='A'?0:1,other=1-a,p=phones[a],q=phones[other];
  await p.getByTestId('island-roll').click();await expect.poll(async()=>await p.getByTestId('island-end').count()+await p.getByTestId('island-position-0').count()).toBeGreaterThan(0);
  if(await p.getByText('Переместите шторм',{exact:true}).count()>0){await p.getByTestId('island-position-0').click();await p.getByTestId('island-confirm-position').click()}
  await expect(p.getByTestId('island-end')).toBeVisible();
  const before=await counts(a),opponent=await counts(other);
  const give=before.findIndex((n,i)=>n>0&&opponent.some((m,j)=>m>0&&j!==i));const want=give<0?-1:opponent.findIndex((n,i)=>n>0&&i!==give);
  if(give>=0&&want>=0){
   await p.getByTestId('island-trade-player-tab').click();
   const form=p.locator('.island-trade-form');await form.locator('select').nth(0).selectOption(resources[give]);await form.locator('select').nth(1).selectOption(resources[want]);await expect(form.locator('.island-trade-summary')).toBeVisible();
   await expect(p.getByTestId('island-confirm-position')).toHaveCount(0);
   expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
   await form.scrollIntoViewIfNeeded();await p.screenshot({path:'test-results/island-trade-form.jpg',quality:90,type:'jpeg'});
   await p.getByTestId('island-offer-submit').click();
   await expect(q.getByTestId('island-accept')).toBeEnabled();await q.getByTestId('island-offer').scrollIntoViewIfNeeded();await q.screenshot({path:'test-results/island-trade-phone.jpg',quality:90,type:'jpeg'});await q.getByTestId('island-accept').click();
   await expect(p.getByTestId('island-offer')).toHaveCount(0);await expect(q.getByTestId('island-offer')).toHaveCount(0);
   const after=await counts(a),received=await counts(other);expect(after[give]).toBe(before[give]-1);expect(after[want]).toBe(before[want]+1);expect(received[give]).toBe(opponent[give]+1);expect(received[want]).toBe(opponent[want]-1);traded=true;
  }else await p.getByTestId('island-end').click();
  await page.waitForTimeout(250);
 }
 expect(traded).toBe(true);
 // Continue with the same two phones through scoring. Use legal upgrades when available.
 const review=page.getByTestId('island-review');
 for(let turn=0;turn<24;turn++){
  const active=(await page.getByTestId('current-player').innerText())==='A'?0:1;
  const p=phones[active];
  if(turn>0){
   await p.getByTestId('island-roll').click();
   const storm=p.getByTestId('island-position-0');
   await expect(p.getByTestId('island-end').or(storm)).toBeVisible();
   if(await storm.isVisible()){
    await storm.click();
    await p.getByTestId('island-confirm-position').click();
   }
  }
  const end=p.getByTestId('island-end');
  await expect(end).toBeVisible();
  const build=p.locator('[data-testid^="island-mode-"]:enabled').last();
  if(await build.isVisible()){
   await build.click();
   await p.getByTestId('island-position-0').click();
   await p.getByTestId('island-confirm-position').click();
   await expect(end.or(p.getByTestId('island-review'))).toBeVisible();
   if(await p.getByTestId('island-review').isVisible())break;
  }
  await end.click();
  const host=page.locator('.island-host');
  await expect(host).toHaveAttribute('data-phase',/^(roll|finished)$/);
  if(await host.getAttribute('data-phase')==='finished')break;
 }
 await expect(review).toBeVisible();
 for(const p of phones)await expect(p.locator('#island-winner')).toHaveText(await page.locator('#island-winner').innerText());
 await page.screenshot({path:'test-results/island-finish.jpg',type:'jpeg',quality:90,animations:'disabled'});
 await review.click();
 await expect(page.getByTestId('island-board')).toBeVisible();
 await expect(phones[1].getByTestId('island-review')).toBeVisible();
 }finally{await Promise.all(contexts.map(c=>c.close()))}
});

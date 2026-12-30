import {test,expect,devices} from '@playwright/test';
import {workerReady,ORIGIN} from './helpers';
test('eight phones share lobby mode, reconnect and resolve a simultaneous draft',async({page,browser,request})=>{
 await workerReady(request);
 await page.setViewportSize({width:1280,height:720});
 await page.goto('/#/host?game=seven-horizons');
 await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText();
 await expect(page.getByTestId('lobby-qr')).toBeVisible();
 await expect(page.getByTestId('game-start')).toBeDisabled();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('3 эпохи · 12 выборов');
 await page.getByTestId('settings-short').click();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('3 эпохи · 9 выборов');
 const contexts=await Promise.all(Array.from({length:8},(_,i)=>browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium',...(i===7?{viewport:{width:320,height:680}}:{})})));
 try{
  const phones=await Promise.all(contexts.map(c=>c.newPage()));
  const colors=['red','blue','green','yellow','purple','orange','pink','cyan'];
  for(let i=0;i<8;i++){
   const p=phones[i];await p.goto(ORIGIN+'/#/join?code='+code);
   await p.getByTestId('nickname').fill(['Alice','Bob','Carol','Dan','Eve','Frank','Grace','Hugo'][i]);
   await p.getByTestId('color-'+colors[i]).click();await p.getByTestId('join-submit').click();
   await expect(p.getByTestId('room-code')).toHaveText(code);
   await expect(p.getByTestId('lobby-game-goal')).toHaveText('3 эпохи · 9 выборов');
   await p.getByTestId('turn-ready').click();
   await expect(p.getByTestId('turn-ready')).toHaveAttribute('aria-pressed','true');
   await expect(page.getByTestId('lobby-ready-count')).toHaveText((i+1)+'/'+(i+1));
  }
  await expect(page.getByTestId('room-player')).toHaveCount(8);
  const ninth=await request.post('http://localhost:8787/api/rooms/'+code+'/join',{headers:{Origin:ORIGIN},data:{nickname:'Ninth',color:'teal'}});
  expect(ninth.status()).toBe(409);
  expect(await ninth.json()).toMatchObject({error:'Room is full'});
  await expect(page.getByTestId('game-start')).toBeEnabled();
  await expect(page.getByTestId('game-start')).toBeInViewport();
  expect(await phones[7].evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  await page.screenshot({path:'test-results/lobby-eight-host.jpg',type:'jpeg',quality:91});
  await phones[7].screenshot({path:'test-results/lobby-eight-phone.jpg',type:'jpeg',quality:91});
  // Close the actual player's tab, leaving its seat/session available for rejoin.
  await phones[7].close();
  await expect(page.locator('.seat-offline')).toHaveCount(1);
  await expect(page.getByTestId('game-start')).toBeDisabled();
  await expect(page.getByTestId('lobby-start-status')).toContainText('подключения');
  phones[7]=await contexts[7].newPage();
  // Browser reload restores the existing token; no duplicate player/session.
  await phones[7].goto(ORIGIN+'/#/join?code='+code);
  await phones[7].getByTestId('resume-room').click();
  await expect(phones[7].getByTestId('room-code')).toHaveText(code);
  await expect(page.getByTestId('room-player')).toHaveCount(8);
  await expect(page.locator('.seat-offline')).toHaveCount(0);
  await expect(page.getByTestId('game-start')).toBeEnabled();
  await page.getByTestId('game-start').click();
  for(const p of phones)await expect(p.locator('.horizon-card')).toHaveCount(4);
  await expect(page.locator('.horizon-card')).toHaveCount(0);
  const ids=await Promise.all(phones.map(p=>p.locator('.horizon-card').evaluateAll(cards=>cards.map(c=>c.getAttribute('data-testid')))));
  expect(new Set(ids.flat()).size).toBe(32);
  for(let round=0;round<9;round++){
   const label=await page.getByTestId('horizon-round').innerText();
   for(const p of phones)await p.locator('.horizon-card:enabled').first().click();
   await Promise.all(phones.map(p=>p.getByTestId('horizon-salvage').click()));
   if(round<8){await expect(page.getByTestId('horizon-round')).not.toHaveText(label);for(const p of phones)await expect(p.locator('.horizon-card:enabled').first()).toBeVisible();}
   if(round===3){
    await phones[2].reload();
    await expect(phones[2].locator('.horizon-card:enabled').first()).toBeVisible();
    await page.screenshot({path:'test-results/lobby-eight-game.jpg',type:'jpeg',quality:91,animations:'disabled'});
   }
  }
  await expect(page.locator('.horizon-results')).toBeVisible();
  await expect(page.locator('.horizon-result')).toHaveCount(8);
  await expect(page.getByTestId('horizon-review')).toBeInViewport({ratio:1});
  expect(await page.locator('.horizon-results').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);
  await expect(phones[7].locator('.horizon-results')).toBeVisible();
  await page.screenshot({path:'test-results/lobby-eight-results.jpg',type:'jpeg',quality:91});
 }finally{await Promise.all(contexts.map(c=>c.close()))}
});

import {test,expect,devices} from '@playwright/test';
import {workerReady} from './helpers';
test('all five game guides have goal, turns, example and bilingual accessible dialog',async({page,browser})=>{
 await page.goto('/games/');await page.getByTestId('open-rules').click();await expect(page.getByTestId('rules-dialog')).toBeVisible();
 for(const id of ['tile-kingdom','loot-betrayal','crown-conspiracy','island-traders','seven-horizons']){
  await page.getByTestId('rules-tab-'+id).click();const content=page.getByTestId('rules-dialog').getByTestId('rules-'+id);await expect(content.locator('li')).toHaveCount(3);await expect(content.locator('.rules-example')).toBeVisible();
 }
 await page.screenshot({path:'test-results/rules-desktop.jpg',type:'jpeg',quality:90});
 await page.keyboard.press('Escape');await expect(page.getByTestId('rules-dialog')).not.toBeVisible();await expect(page.getByTestId('open-rules')).toBeFocused();
 await page.getByRole('button',{name:'RU / EN'}).click();await page.getByTestId('open-rules').click();await expect(page.getByTestId('rules-dialog')).toContainText('How to play');
 await page.getByTestId('rules-understood').click();await expect(page.getByTestId('rules-dialog')).not.toBeVisible();
 const ctx=await browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium',viewport:{width:320,height:680}});
 try{
 const p=await ctx.newPage();await p.goto('http://localhost:5173/games/');await p.getByTestId('open-rules').click();await p.getByTestId('rules-tab-island-traders').click();
 await expect(p.getByTestId('rules-dialog').getByTestId('rules-island-traders')).toBeVisible();
 expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 expect(await p.locator('.rules-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+2)).toBe(true);
 await p.screenshot({path:'test-results/rules-phone.jpg',type:'jpeg',quality:90});await p.getByTestId('rules-understood').click();await expect(p.getByTestId('rules-dialog')).not.toBeVisible();
 await p.getByTestId('guide-island-traders').locator('summary').click();await expect(p.getByTestId('guide-island-traders').locator('.rules-content')).toBeVisible();
 }finally{await ctx.close()}
});
test('rules select actual game in lobby and during a live match; closing preserves game state',async({page,browser,request})=>{
 await workerReady(request);await page.goto('/#/host?game=seven-horizons');await page.getByTestId('host-create-submit').click();const code=await page.getByTestId('room-code').innerText();
 await page.getByTestId('open-rules').click();await expect(page.getByTestId('rules-dialog').getByTestId('rules-seven-horizons')).toBeVisible();await page.getByTestId('close-rules').click();
 const ctxs=await Promise.all([browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium',viewport:{width:320,height:680}}),browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium',viewport:{width:320,height:680}})]);
 try{
 const phones=await Promise.all(ctxs.map(c=>c.newPage()));for(let i=0;i<2;i++){const p=phones[i];await p.goto('http://localhost:5173/#/join?code='+code);await p.getByTestId('nickname').fill(i?'B':'A');await p.getByTestId(i?'color-blue':'color-red').click();await p.getByTestId('join-submit').click();await expect(p.getByTestId('room-code')).toHaveText(code)}
 await expect(page.getByTestId('room-player')).toHaveCount(2);await page.getByTestId('settings-short').click();await page.getByTestId('game-start').click();await expect(phones[0].locator('.horizon-card')).toHaveCount(4);
 await phones[0].getByTestId('open-rules').click();await expect(phones[0].getByTestId('rules-dialog').getByTestId('rules-seven-horizons')).toBeVisible();await expect(phones[0].locator('.rules-timing')).toBeVisible();await phones[0].getByTestId('close-rules').click();await expect(phones[0].locator('.horizon-card')).toHaveCount(4);
 expect(await phones[0].evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 await phones[0].locator('.horizon-card').first().click();await phones[0].getByTestId('horizon-salvage').click();await expect(page.getByTestId('horizon-ready-count')).toHaveText('1/2');
 }finally{await Promise.all(ctxs.map(c=>c.close()))}
});

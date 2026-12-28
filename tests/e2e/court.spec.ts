import {test,expect,devices} from '@playwright/test';
import {workerReady} from './helpers';
test('secret roles remain private; two phones build cities through a complete short game',async({page,browser,request})=>{
 await workerReady(request);await page.goto('/#/host?game=crown-conspiracy');await expect(page.getByTestId('choose-crown-conspiracy')).toHaveAttribute('aria-pressed','true');await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText();const ctx=await Promise.all([browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'}),browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'})]);
 try{
  const phones=await Promise.all(ctx.map(c=>c.newPage()));
  for(let i=0;i<2;i++){const p=phones[i];await p.goto('http://localhost:5173/#/join?code='+code);await p.getByTestId('nickname').fill(i?'Bob':'Alice');await p.getByTestId(i?'color-blue':'color-red').click();await p.getByTestId('join-submit').click();await expect(p.getByTestId('room-code')).toHaveText(code)}
  await expect(page.getByTestId('room-player')).toHaveCount(2);await page.getByTestId('settings-short').click();await page.getByTestId('game-start').click();
  await expect(phones[0].locator('.court-role-card')).toHaveCount(6);await expect(phones[1].locator('.court-role-card')).toHaveCount(0);await expect(page.locator('.court-role-card')).toHaveCount(0);
  await phones[0].screenshot({path:'test-results/court-role-draft.jpg',type:'jpeg',quality:90});
  const first=phones[0].locator('.court-role-card').first();await first.click();await phones[0].getByTestId('court-confirm-role').click();
  await expect(phones[0].getByTestId('court-own-role')).toBeVisible();await expect(phones[1].getByTestId('court-own-role')).toHaveCount(0);await expect(phones[1].locator('.court-role-card')).toHaveCount(5);await expect(page.locator('.court-active')).not.toContainText(await phones[0].getByTestId('court-own-role').innerText());
  expect(await phones[0].evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  const actionable='.court-role-card, [data-testid="court-skip-mark"], [data-testid="court-income-coins"], [data-testid="court-end"]';
  let actions=0,built=0;
  while(!(await page.locator('.court-results').count())&&actions++<130){
    await expect.poll(async()=>{
      if(await page.locator('.court-results').count())return true;
      const current=await page.getByTestId('current-player').innerText();
      return phones[current==='Alice'?0:1].locator(actionable).first().isEnabled({timeout:500}).catch(()=>false);
    }).toBe(true);
    if(await page.locator('.court-results').count())break;
    const active=(await page.getByTestId('current-player').innerText())==='Alice'?0:1,p=phones[active];
    const role=p.locator('.court-role-card').first();
    // The host and the phone receive their state updates independently. Wait for
    // the actual action to disappear before selecting the next move on this phone.
    if(await role.count()){
      await role.click();await p.getByTestId('court-confirm-role').click();
      await expect(p.getByTestId('court-confirm-role')).toHaveCount(0);
    }
    else if(await p.getByTestId('court-skip-mark').count()){
      await p.getByTestId('court-skip-mark').click();
      await expect(p.getByTestId('court-skip-mark')).toHaveCount(0);
    }
    else if(await p.getByTestId('court-income-coins').count()){
      const cards=await p.locator('.court-district-card').count();
      const draw=p.getByTestId('court-income-blueprints');
      if(cards<=1&&await draw.isEnabled())await draw.click();else await p.getByTestId('court-income-coins').click();
      await expect(p.getByTestId('court-income-coins')).toHaveCount(0);
    }else if(await p.locator('[data-testid^="court-build-"]:enabled').count()){
      const build=p.locator('[data-testid^="court-build-"]:enabled').first();
      const buttonId=await build.getAttribute('data-testid');
      await build.click();
      await expect(p.getByTestId(buttonId!)).toHaveCount(0);
      built++;
      if(built===2){await page.waitForTimeout(250);await page.screenshot({path:'test-results/court-city-host.jpg',type:'jpeg',quality:90});await p.screenshot({path:'test-results/court-city-phone.jpg',type:'jpeg',quality:90})}
    }else if(await p.getByTestId('court-end').count()){
      await p.getByTestId('court-end').click();
      await expect(p.getByTestId('court-end')).toHaveCount(0);
    }
  }
  await expect(page.locator('.court-results')).toBeVisible({timeout:10000});expect(built).toBeGreaterThan(0);expect(actions).toBeLessThan(130);
  await page.screenshot({path:'test-results/court-finish.jpg',type:'jpeg',quality:90});
 }finally{await Promise.all(ctx.map(c=>c.close()))}
});

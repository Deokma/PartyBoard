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
 await expect(page.getByTestId('room-player')).toHaveCount(2);await page.getByTestId('game-start').click();
 await expect(page.locator('.dungeon-arena')).toBeVisible();await expect(page.locator('.loot-card')).toHaveCount(0);
 for(const p of phones){await expect(p.locator('.loot-card')).toHaveCount(3);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true)}
 const a=await phones[0].locator('.loot-card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-testid'))),b=await phones[1].locator('.loot-card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-testid')));expect(a.some(id=>b.includes(id))).toBe(false);
 const own=phones[0].locator('.loot-card').first();
 await own.click();await expect(phones[0].getByTestId('dungeon-card-dialog')).toBeVisible();
 await expect(phones[0].getByTestId('dungeon-card-dialog').locator('.dungeon-illustration')).toBeVisible();
 await expect(phones[0].getByTestId('dungeon-card-dialog').locator('.loot-description')).not.toBeEmpty();
 await phones[0].screenshot({path:'test-results/dungeon-card-detail.jpg',type:'jpeg',quality:90});
 await phones[0].getByTestId('dungeon-close-card').click();await expect(phones[0].locator('.loot-card')).toHaveCount(3);
 let battle=false;
 for(let n=0;n<20&&!battle;n++){const active=(await page.getByTestId('current-player').innerText())==='First'?0:1;await phones[active].getByTestId('dungeon-open').click();await expect.poll(async()=>await phones[1-active].getByTestId('dungeon-pass').count()+await phones[1-active].getByTestId('dungeon-open').count()).toBeGreaterThan(0);if(await phones[1-active].getByTestId('dungeon-pass').count()){battle=true;await page.waitForTimeout(450);await page.screenshot({path:'test-results/dungeon-host.jpg',type:'jpeg'});await phones[1-active].screenshot({path:'test-results/dungeon-phone.jpg',type:'jpeg'});const playable=phones[1-active].locator('.loot-card[data-playable=true]').first();if(await playable.count()){await playable.click();await expect(phones[1-active].getByTestId('dungeon-play-card')).toBeEnabled();await phones[1-active].getByTestId('dungeon-play-card').click();await expect(phones[1-active].getByTestId('dungeon-card-dialog')).toHaveCount(0)}else{await phones[1-active].getByTestId('dungeon-pass').click();}await phones[active].getByTestId('dungeon-fight').click();await expect(phones[1-active].getByTestId('dungeon-open')).toBeVisible();}}
 expect(battle).toBe(true);
 }finally{await Promise.all(contexts.map(c=>c.close()))}
});
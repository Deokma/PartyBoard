import {test,expect,devices} from '@playwright/test';
test('main game shelf shows five distinct games without hiding the living valley',async({page,browser})=>{
 await page.setViewportSize({width:1280,height:720});await page.goto('/');
 const list=page.getByTestId('home-game-list');
 await expect(list.locator('.home-game')).toHaveCount(5);
 await expect(page.getByTestId('create-room')).toBeVisible();await expect(page.getByTestId('home-loot-betrayal')).toBeVisible();await expect(page.getByTestId('home-crown-conspiracy')).toBeVisible();
 await expect(page.locator('.scenery.live canvas')).toBeVisible({timeout:20000});
 await page.waitForTimeout(1000);await page.screenshot({path:'test-results/partyboard-menu-host.jpg',type:'jpeg',quality:90});
 await page.getByTestId('home-loot-betrayal').click();await expect(page.getByTestId('choose-loot-betrayal')).toHaveAttribute('aria-pressed','true');
 const context=await browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'});
 try{const phone=await context.newPage();await phone.goto('http://localhost:5173/');await expect(phone.getByTestId('home-game-list').locator('.home-game')).toHaveCount(5);await expect(phone.getByTestId('join-room')).toBeVisible();expect(await phone.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 await phone.waitForTimeout(750);await phone.screenshot({path:'test-results/partyboard-menu-phone.jpg',type:'jpeg',quality:90,fullPage:false});await phone.getByTestId('join-room').click();await expect(phone.getByTestId('join-code')).toBeVisible();}finally{await context.close()}
});

import { test, expect, devices, type BrowserContext } from '@playwright/test';
import { workerReady } from './helpers';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

test('TV lobby and two mobile controllers create and start a real game',async({browser,page,request},testInfo)=>{
  await workerReady(request);
  const visuals=resolve(__dirname,'../..','test-results','visuals');
  await mkdir(visuals,{recursive:true});
  await page.goto('/');
  await page.getByTestId('create-room').click();
  await page.getByTestId('host-create-submit').click();
  const code=page.getByTestId('room-code');
  await expect(code).toHaveText(/^[A-Z0-9]{4}$/);
  const roomCode=(await code.innerText()).trim();
  const mobile:BrowserContext[]=[];
  try {
    for(const [nickname,color] of [['Lena','red'],['Max','blue']]){
      const controller=await browser.newContext({...devices['iPhone 13'],viewport:{width:390,height:844},baseURL:'http://localhost:5173'});
      mobile.push(controller);
      const phone=await controller.newPage();
      await phone.goto('/');
      await phone.getByTestId('join-room').click();
      await phone.getByTestId('join-code').fill(roomCode);
      await phone.getByTestId('nickname').fill(nickname);
      await phone.getByTestId('color-'+color).click();
      await phone.getByTestId('join-submit').click();
      const ready=phone.getByTestId('turn-ready');
      await expect(ready).toBeVisible();
      await ready.click();
    }
    await expect(page.getByTestId('room-player')).toHaveCount(2);
    await testInfo.attach('host-lobby',{body:await page.screenshot({path:resolve(visuals,'host-lobby.png')}),contentType:'image/png'});
    await page.getByTestId('game-start').click();
    await expect(page.getByTestId('game-status')).toBeVisible();
    await expect(page.getByTestId('current-player')).toBeVisible();
    const phones=mobile.map(c=>c.pages()[0]);
    for(const phone of phones)await expect(phone.getByTestId('personal-score')).toBeVisible();
    const player=await Promise.any(phones.map(async phone=>{
      await phone.getByTestId('confirm-tile').waitFor({state:'visible',timeout:15_000});
      return phone;
    }));
    const placements=player.locator('[data-testid^="placement-"]');
    for(let i=0;i<3 && !(await placements.count()); i++)await player.getByTestId('rotate-cw').click();
    await expect(placements.first()).toHaveCount(1);
    const details = player.locator('details').filter({ has: placements.first() });
    if(await details.count() && !await placements.first().isVisible()) await details.locator('summary').click();
    await expect(placements.first()).toBeVisible();
    await placements.first().click();
    await player.getByTestId('confirm-tile').click();
    await expect(player.getByTestId('skip-meeple')).toBeVisible();
    await player.getByTestId('skip-meeple').click();
    const end=player.getByTestId('end-turn');
    await expect(end).toBeVisible(); await end.click();
    await testInfo.attach('host-board',{body:await page.screenshot({path:resolve(visuals,'host-board.png')}),contentType:'image/png'});
    await testInfo.attach('phone-board',{body:await phones[0].screenshot({path:resolve(visuals,'phone-board.png')}),contentType:'image/png'});
    await phones[0].reload();
    await expect(phones[0].getByTestId('personal-score')).toBeVisible();
    await expect(phones[0].getByTestId('nickname')).toHaveCount(0);
  }finally{await Promise.all(mobile.map(c=>c.close()));}
});

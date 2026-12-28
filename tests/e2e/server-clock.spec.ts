import {test,expect,devices,type Page} from '@playwright/test';
import {ORIGIN,workerReady} from './helpers';

async function timerSeconds(page:Page):Promise<number>{
  const text=(await page.locator('.countdown').textContent())??'';
  const match=/^(\d+):(\d\d)$/.exec(text.trim());
  return match?Number(match[1])*60+Number(match[2]):-1;
}

test('host and phones use server countdown despite different device clocks',async({page,browser,request})=>{
  await workerReady(request);
  // Fixed wall-clock values still leave performance.now and timers running.
  await page.clock.setFixedTime(new Date(Date.now()+300_000));
  await page.goto('/#/host?game=tile-kingdom');
  await page.getByTestId('host-create-submit').click();
  const code=await page.getByTestId('room-code').innerText();
  const contexts=await Promise.all([0,1].map(()=>browser.newContext({...devices['iPhone 13']})));
  try{
    const phones=await Promise.all(contexts.map(c=>c.newPage()));
    for(let i=0;i<phones.length;i++){
      const phone=phones[i];
      await phone.clock.setFixedTime(new Date(Date.now()-(i+1)*300_000));
      await phone.goto(ORIGIN+'/#/join?code='+code);
      await phone.getByTestId('nickname').fill(['FastHostPhone1','FastHostPhone2'][i]);
      await phone.getByTestId('color-'+['red','blue'][i]).click();
      await phone.getByTestId('join-submit').click();
      await expect(phone.getByTestId('room-code')).toHaveText(code);
    }
    await page.locator('.settings-panel select').selectOption('60');
    await expect(page.getByTestId('game-start')).toBeEnabled();
    await page.getByTestId('game-start').click();
    const clients=[page,...phones];
    for(const client of clients)await expect(client.locator('.countdown')).toBeVisible();
    const initial=await Promise.all(clients.map(timerSeconds));
    expect(Math.max(...initial)).toBeLessThanOrEqual(60);
    expect(Math.min(...initial)).toBeGreaterThan(35);
    expect(Math.max(...initial)-Math.min(...initial)).toBeLessThanOrEqual(2);
    // Change the phone's clock after the match starts; the countdown must tick,
    // not jump to zero or gain minutes.
    await phones[0].clock.setFixedTime(new Date(Date.now()+600_000));
    await expect.poll(async()=>await timerSeconds(phones[0])).toBeLessThan(initial[1]);
    const later=await Promise.all(clients.map(timerSeconds));
    expect(Math.min(...later)).toBeGreaterThan(0);
    expect(Math.max(...later)-Math.min(...later)).toBeLessThanOrEqual(2);
  }finally{await Promise.all(contexts.map(c=>c.close()))}
});

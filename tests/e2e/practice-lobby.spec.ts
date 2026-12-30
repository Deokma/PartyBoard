import {test, expect} from '@playwright/test';
import {ORIGIN, workerReady} from './helpers';

test('phone practice stays local and yields to a private simultaneous draft', async({page,browser,request})=>{
  await workerReady(request);
  await page.goto('/#/host?game=seven-horizons');
  await page.getByTestId('host-create-submit').click();
  const code=await page.getByTestId('room-code').innerText();
  await page.getByTestId('settings-short').click();
  const phones=await Promise.all([320,390].map(width=>browser.newPage({
    viewport:{width,height:width===320?640:844},isMobile:true,hasTouch:true
  })));
  const [learner,other]=phones;
  try {
    for(const [i,p] of phones.entries()){
      await p.goto(ORIGIN+'/#/join?code='+code);
      await p.getByTestId('nickname').fill(i?'Лиза':'Саша');
      await p.getByTestId('color-'+(i?'blue':'red')).click();
      await p.getByTestId('join-submit').click();
      await expect(p.getByTestId('room-code')).toHaveText(code);
    }
    await learner.getByTestId('turn-ready').click();
    const meter=page.getByTestId('lobby-ready-count');
    await expect(meter).toHaveText('1/2');
    await learner.locator('.mobile-ready').getByTestId('practice-seven-horizons').click();
    const lesson=learner.getByTestId('practice');
    await lesson.getByTestId('answer-1').click();
    await expect(lesson.getByTestId('lesson-next')).toBeDisabled();
    await lesson.getByTestId('answer-0').click();
    await lesson.getByTestId('lesson-next').click();
    await expect(lesson.locator('h2')).toContainText('2/3');
    expect(await lesson.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    for(const p of [page,other]){
      await expect(p.getByTestId('practice')).toHaveCount(0);
      await expect(p.getByTestId('room-code')).toHaveText(code);
    }
    await expect(other.getByTestId('turn-ready')).toHaveAttribute('aria-pressed','false');
    await expect(meter).toHaveText('1/2');
    await other.getByTestId('turn-ready').click();
    await expect(meter).toHaveText('2/2');
    await expect(lesson.locator('h2')).toContainText('2/3');
    const qr=page.getByTestId('lobby-qr');
    await expect(qr).toBeVisible();
    await expect.poll(()=>qr.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
    await other.getByTestId('open-rules').click();
    const guide=other.getByTestId('rules-dialog');
    await guide.getByTestId('practice-seven-horizons').click();
    await expect(other.getByTestId('practice')).toBeVisible();
    await page.getByTestId('game-start').click();
    for(const p of phones){
      await expect(p.locator('.horizon-card')).toHaveCount(4);
      await expect(p.getByTestId('practice')).toHaveCount(0);
      await expect(p.getByTestId('rules-dialog')).not.toBeVisible();
    }
    const card=learner.locator('.horizon-card').first();
    const id=await card.getAttribute('data-testid');
    expect(id).toBeTruthy();
    await card.click();
    await learner.getByTestId('horizon-build').click();
    await expect(page.getByTestId('horizon-ready-count')).toHaveText('1/2');
    await expect(page.locator('.horizon-card')).toHaveCount(0);
    await expect(other.getByTestId(id!)).toHaveCount(0);
    await expect(other.locator('.horizon-card:enabled')).toHaveCount(4);
    for(const p of [page,other]) await expect(p.locator('.new-landmark')).toHaveCount(0);
  } finally {await Promise.all(phones.map(p=>p.close()));}
});

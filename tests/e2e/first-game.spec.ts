import {test, expect} from '@playwright/test';
import {workerReady} from './helpers';

test('selling is distinct from passing, and a private build appears only after both choices',async({page,browser,request})=>{
  await workerReady(request);
  await page.goto('/#/host?game=seven-horizons');
  await page.getByTestId('host-create-submit').click();
  const code=await page.getByTestId('room-code').innerText();
  const pages=await Promise.all([320,390].map(width=>browser.newPage({
    viewport:{width,height:width===320?640:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'
  })));
  const [seller,builder]=pages;
  try {
    for(const [i,p] of pages.entries()){
      await p.goto('http://localhost:5173/#/join?code='+code);
      await p.getByTestId('nickname').fill(i?'Лиза':'Саша');
      await p.getByTestId('color-'+(i?'blue':'red')).click();
      await p.getByTestId('join-submit').click();
      await expect(p.getByTestId('room-code')).toHaveText(code);
    }
    await expect(page.getByTestId('room-player')).toHaveCount(2);
    await page.getByTestId('game-start').click();
    for(const p of pages){
      await p.locator('.horizon-card').first().click();
      await expect(p.getByTestId('horizon-build-preview')).toContainText('Сейчас');
      await expect(p.getByTestId('horizon-salvage')).toContainText('Продать');
      await expect(p.getByTestId('horizon-build')).toBeInViewport();
      expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
    }
    await expect(seller.locator('.horizon-hand>p')).toContainText('Лиза');
    await seller.screenshot({path:'test-results/horizon-price-320.jpg'});
    await builder.getByTestId('horizon-build').click();
    await expect(builder.locator('.horizon-locked')).toBeVisible();
    await expect(page.getByTestId('horizon-ready-count')).toHaveText('1/2');
    await expect(page.locator('.new-landmark')).toHaveCount(0);
    await expect(page.locator('.horizon-impact')).toHaveCount(0);
    await seller.getByTestId('horizon-salvage').click();
    const result=seller.getByTestId('horizon-last-move');
    await expect(result).toContainText('Продано');
    await expect(result.locator('summary b')).toHaveText(['+3','+1']);
    await result.locator('summary').click();
    await expect(result.locator('p')).toContainText('Эффект карты не применяется');
    await expect(page.locator('.new-landmark')).toHaveCount(1);
    await expect(seller.locator('.new-landmark')).toHaveCount(0);
    await expect(builder.locator('.new-landmark')).toHaveCount(1);
    await builder.locator('.horizon-own').click();
    await expect(builder.locator('.horizon-research')).toContainText('Медицина');
    await builder.screenshot({path:'test-results/horizon-research.jpg'});
    await seller.getByTestId('open-rules').click();
    const rules=seller.getByTestId('rules-seven-horizons');
    await rules.getByText('С кем сравнивают охрану?').click();
    await expect(rules.getByText(/Вдвоём сравнение одно/)).toBeVisible();
    await expect(rules).toContainText('9 решений');
  } finally {await Promise.all(pages.map(p=>p.close()));}
});

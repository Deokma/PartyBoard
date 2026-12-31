import {test,expect,devices} from '@playwright/test';
import {workerReady,ORIGIN} from './helpers';
test('Tile Kingdom expansions selectable and synced to phones, with large piece available',async({page,browser,request})=>{
 await workerReady(request);
 await page.setViewportSize({width:1280,height:720});
 await page.goto('/games/');
 await page.getByRole('button',{name:'PartyBoard',exact:true}).click();
 await expect(page.locator('h1')).toContainText('Один экран.');
 await page.goto('/#/host?game=tile-kingdom');
 await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('71 плитка + старт');
 await expect(page.getByTestId('expansion-inns')).not.toBeChecked();
 await expect(page.getByTestId('expansion-traders')).not.toBeChecked();
 await page.getByTestId('expansion-inns').click();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('89 плиток + старт');
 await page.getByTestId('expansion-traders').click();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('113 плиток + старт');
 await page.locator('.tk-inns-card').click();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('95 плиток + старт');
 await page.locator('.tk-inns-card').click();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('113 плиток + старт');
 await page.getByTestId('settings-short').click();
 await expect(page.getByTestId('lobby-game-goal')).toHaveText('35 плиток + старт');
 const contexts=await Promise.all([0,1].map(()=>browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium',viewport:{width:320,height:680}})));
 try{
  const phones=await Promise.all(contexts.map(c=>c.newPage()));
  for(let i=0;i<2;i++){
   const phone=phones[i]!;
   await phone.goto(ORIGIN+'/#/join?code='+code);
   await phone.getByTestId('nickname').fill(i?'Bob':'Alice');

   await phone.getByTestId('join-submit').click();
   await expect(phone.getByTestId('lobby-game-goal')).toHaveText('35 плиток + старт');
   await expect(phone.getByText('Трактиры и соборы · Купцы и строители')).toBeVisible();
  }
  await expect(page.getByTestId('game-start')).toBeInViewport();
  await page.screenshot({path:'test-results/expansions-lobby.png',fullPage:true});
  await page.getByTestId('game-start').click();
  const active=phones[0]!;
  await expect(active.getByTestId('confirm-tile')).toBeVisible();
  await expect(active.locator('.tk-mobile-goods')).toBeVisible();
  for(let i=0;i<4;i++){
   if(await active.locator('[data-testid^="placement-"]').count())break;
   await active.getByTestId('rotate-cw').click();
  }
  await active.locator('[data-testid^="placement-"]').first().click();
  await active.getByTestId('confirm-tile').click();
  await expect(active.getByTestId('piece-large')).toBeVisible();
  await expect(active.getByTestId('piece-builder')).toBeDisabled();
  await expect(active.getByTestId('piece-builder')).toContainText('Нужно продолжить свой город или дорогу');
  await expect(active.getByTestId('piece-pig')).toBeDisabled();
  await expect(active.getByTestId('piece-pig')).toContainText('Нужно продолжить своё поле');
  await expect(active.getByTestId('live-good-wine')).toContainText('Вино');
  await expect(active.getByTestId('live-good-wine')).toContainText('Пока нет лидера');
  await active.getByRole('button',{name:'RU / EN'}).click();
  await expect(active.getByTestId('piece-builder')).toContainText('Extend your city or road');
  await expect(active.getByTestId('live-good-wine')).toContainText('Wine');
  await active.getByRole('button',{name:'EN / RU'}).click();
  await active.getByTestId('piece-large').click();
  await active.locator('.feature-list button').first().click();
  await expect(active.getByTestId('confirm-meeple')).toHaveText('Поставить большую фигурку');
  await active.screenshot({path:'test-results/expansions-mobile.png',fullPage:true});
  expect(await active.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  await active.getByTestId('confirm-meeple').click();
  await expect(phones[1]!.getByTestId('confirm-tile')).toBeVisible();
  await expect(page.getByTestId('current-player')).toHaveText('Bob');
  page.once('dialog',dialog=>dialog.dismiss());
  await page.getByRole('button',{name:'PartyBoard',exact:true}).click();
  await expect(page.getByTestId('current-player')).toHaveText('Bob');
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'PartyBoard',exact:true}).click();
  await expect(page.locator('h1')).toContainText('Один экран.');
  await expect(phones[1]!.getByTestId('room-ended')).toBeVisible();
 } finally {await Promise.all(contexts.map(c=>c.close()));}
});

test('final goods review explains ties, zero and personal points in both languages',async({page})=>{
 await page.setViewportSize({width:320,height:680});
 await page.goto('/#/host');
 await page.evaluate(async()=>{const path='/src/tile-goods.fixture.tsx';const mod=await import(path);mod.showGoodsReview()});
 await expect(page.getByTestId('review-total')).toHaveText('30');
 const summary=page.locator('.tk-result-goods summary');
 await expect(summary).toContainText('+30');
 await summary.click();
 await expect(page.getByTestId('final-good-wine')).toContainText('Ничья: Alice, Bob');
 await expect(page.getByTestId('final-good-wine')).toContainText('+20');
 await expect(page.getByTestId('final-good-grain')).toContainText('Никто не собрал');
 await expect(page.getByTestId('final-good-grain')).toContainText('+0');
 await expect(page.getByTestId('final-good-cloth')).toContainText('Лидер: Bob');
 await expect(page.getByTestId('final-good-cloth')).toContainText('+10');
 await page.getByTestId('review-player').selectOption('a');
 await expect(page.getByTestId('review-total')).toHaveText('10');
 await expect(page.getByTestId('final-good-wine')).toContainText('Alice: 2');
 await expect(page.getByTestId('final-good-wine')).toContainText('+10');
 await expect(page.getByTestId('final-good-cloth')).toContainText('+0');
 await page.getByTestId('review-player').selectOption('b');
 await expect(page.getByTestId('final-good-cloth')).toContainText('Bob: 3');
 await expect(page.getByTestId('final-good-cloth')).toContainText('+10');
 await page.getByTestId('fixture-locale').click();
 await expect(page.getByTestId('final-good-wine')).toContainText('Wine');
 await expect(page.getByTestId('final-good-grain')).toContainText('Nobody collected this good');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 await page.screenshot({path:'test-results/expansions-goods-review.png',fullPage:true});
});

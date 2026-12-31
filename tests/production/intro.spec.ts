import {test, expect} from '@playwright/test';

test('presentation loads the trailer on demand and links to the shared screen', async ({page}) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().endsWith('.mp4')) requests.push(request.url());
  });
  await page.goto('./');
  await expect(page.locator('h1')).toContainText('Один экран.');
  const watch = page.getByRole('button', {name: /Смотреть трейлер/});
  await expect(watch).toBeVisible();
  await expect(watch).not.toContainText(/0:39/);
  expect(requests).toHaveLength(0);
  await watch.click();
  const cinema = page.getByRole('dialog');
  await expect(cinema).toBeVisible();
  const movie = cinema.locator('video');
  await expect(movie).toHaveAttribute('src', /\/PartyBoard\/assets\/partyboard-friends-.*\.mp4$/);
  if (await movie.evaluate(video => video.canPlayType('video/mp4; codecs="avc1.640029, mp4a.40.2"'))) {
    await expect.poll(() => movie.evaluate(video => video.currentTime)).toBeGreaterThan(0);
    expect(await movie.evaluate(video => [video.videoWidth, video.videoHeight])).toEqual([1920, 1080]);
  }
  await expect(cinema.getByTestId('trailer-play')).toBeVisible();
  await expect(cinema.getByTestId('trailer-seek')).toBeVisible();
  await expect(cinema.getByTestId('trailer-mute')).toBeVisible();
  expect(await movie.evaluate(video => video.controls)).toBe(false);
  const player=cinema.locator('.cinema');
  const controls=cinema.locator('.cinema-controls');
  await expect(player).toHaveCSS('border-top-width','0px');
  expect(await player.evaluate(node=>parseFloat(getComputedStyle(node).borderTopLeftRadius))).toBeGreaterThan(0);
  await expect(controls).toHaveCSS('position','absolute');
  await expect(controls).toHaveCSS('background-color','rgba(8, 15, 24, 0.38)');
  const stage=await movie.boundingBox(), bar=await controls.boundingBox();
  expect(stage && bar && bar.y>=stage.y && bar.y+bar.height<=stage.y+stage.height+1).toBeTruthy();

  if (await movie.evaluate(video => video.readyState >= 1)) {
    await cinema.getByTestId('trailer-play').click();
    await expect.poll(() => movie.evaluate(video => video.paused)).toBe(true);
    await cinema.getByTestId('trailer-mute').click();
    await expect.poll(() => movie.evaluate(video => video.muted)).toBe(true);
    await cinema.getByTestId('trailer-seek').fill('0.5');
    await expect.poll(() => movie.evaluate(video => video.currentTime/video.duration)).toBeCloseTo(0.5, 1);
  }
  await page.keyboard.press('Escape');
  await expect(cinema).not.toBeVisible();
  await expect(page.locator('video')).not.toHaveAttribute('src', /.+/);
  await expect(watch).toBeFocused();
  await page.getByRole('link', {name: /Island Traders/}).click();
  await expect(page).toHaveURL(/\/games\/#\/host/);
  await expect(page.getByTestId('choose-island-traders')).toHaveAttribute('aria-pressed', 'true');
});

test('phone presentation fits 320 px and opens the join form', async ({page}) => {
  await page.setViewportSize({width:320, height:640});
  await page.goto('./intro/');
  await expect(page.locator('#games a')).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', {name:/Смотреть трейлер/}).click();
  const cinema=page.getByRole('dialog');
  await expect(cinema).toBeVisible();
  const box=await cinema.boundingBox();
  expect(box && box.width<=320 && box.x>=0).toBeTruthy();
  await page.getByRole('button', {name:'Закрыть трейлер'}).click();
  await expect(cinema).not.toBeVisible();
  await page.getByRole('link', {name:'Войти по коду'}).click();
  await expect(page).toHaveURL(/\/games\/#\/join/);
  await expect(page.getByTestId('join-code')).toBeVisible();
});

test('catalog, legacy invite and Party coming soon have independent routes', async ({page}) => {
  await page.goto('./games/');
  await expect(page.getByTestId('home-game-list').locator('.home-game')).toHaveCount(5);
  await page.goto('./#/join?code=AB01');
  await expect(page).toHaveURL(/\/games\/#\/join\?code=AB01$/);
  await expect(page.getByTestId('join-code')).toHaveValue('AB01');
  await page.goto('./party/');
  await expect(page.locator('body')).toContainText('Скоро');
  await expect(page.locator('.party-art img')).toBeVisible();
  await expect.poll(()=>page.locator('.party-art img').evaluate(img=>img.complete && img.naturalWidth>0)).toBe(true);
  await expect(page.locator('.party-art-caption strong')).toHaveText('Абсурдный суд');
  await page.getByRole('button',{name:'English'}).click();
  await expect(page.locator('.party-art-caption strong')).toHaveText('Absurd Court');
  await page.getByRole('button',{name:'Русский'}).click();
  await page.setViewportSize({width:320,height:640});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.goto('./intro/');
  await expect(page.locator('h1')).toContainText('Один экран.');
  await page.getByRole('link', {name:/PartyBoard Party/}).first().click();
  await expect(page).toHaveURL(/\/party\/$/);
  await expect(page.locator('body')).toContainText('Скоро');
});

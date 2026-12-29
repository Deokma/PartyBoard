import {test, expect} from '@playwright/test';

test('presentation loads the trailer on demand and links to the shared screen', async ({page}) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().endsWith('.mp4')) requests.push(request.url());
  });
  await page.goto('./intro');
  const watch = page.getByRole('button', {name: /Смотреть трейлер/});
  await expect(watch).toBeVisible();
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
  await page.keyboard.press('Escape');
  await expect(cinema).not.toBeVisible();
  await expect(page.locator('video')).not.toHaveAttribute('src', /.+/);
  await expect(watch).toBeFocused();
  await page.getByRole('link', {name: /Island Traders/}).click();
  await expect(page.getByTestId('choose-island-traders')).toHaveAttribute('aria-pressed', 'true');
});

test('phone presentation fits 320 px and opens the join form', async ({page}) => {
  await page.setViewportSize({width:320, height:640});
  await page.goto('./intro/');
  await expect(page.locator('#games a')).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('link', {name:'Войти по коду'}).click();
  await expect(page.getByTestId('join-code')).toBeVisible();
});

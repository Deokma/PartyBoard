import {test, expect, devices, type Page} from '@playwright/test';

import {ORIGIN} from './helpers';

const heavyModule = /\/(?:Valley(?:Knight)?\.tsx?|three(?:[._-]|\/)|pixi(?:[._-]|\/)|match\.tsx|(?:Court|Island|Horizon|Dungeon)\.tsx|qrcode\.js)/i;

async function expectLightMenu(page: Page) {
  const modules: string[] = [];
  page.on('request', request => {
    if (request.resourceType()==='script' && heavyModule.test(new URL(request.url()).pathname)) {
      modules.push(request.url());
    }
  });
  await page.goto(ORIGIN+'/games/');
  const covers = page.getByTestId('home-game-list').locator('.home-game img');
  await expect(covers).toHaveCount(5);
  await expect.poll(() => covers.evaluateAll(nodes => nodes.every(node =>
    node instanceof HTMLImageElement && node.naturalWidth>0 && node.currentSrc.includes('-small.webp')
  ))).toBe(true);
  await expect(page.locator('.scenery canvas')).toHaveCount(0);
  await expect(page.getByTestId('home-seven-horizons')).toBeInViewport({ratio:0.99});
  await page.getByTestId('join-room').click();
  await expect(page.getByTestId('join-submit')).toBeInViewport();
  expect(modules).toEqual([]);
}

test('the 320 px menu and join form use small covers and skip game renderers', async ({browser}) => {
  const phone=await browser.newPage({...devices['iPhone 13'], viewport:{width:320,height:568}});
  try {
    await expectLightMenu(phone);
    await phone.getByTestId('join-code').fill('q5j8');
    await expect(phone.getByTestId('join-code')).toHaveValue('Q5J8');
    await phone.getByTestId('nickname').fill('Марта');
    await phone.getByTestId('color-yellow').click();
    await expect(phone.getByTestId('color-yellow')).toHaveAttribute('aria-pressed','true');
    await expect(phone.getByTestId('join-submit')).toBeEnabled();
    expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  } finally { await phone.close(); }
});

test('reduced motion desktop menu avoids loading Three.js', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await expectLightMenu(page);
});

test('slow or missing cover art keeps the shelf and the 320 px picker usable',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:320,height:568});
  let release!:()=>void;
  const delayed=new Promise<void>(resolve=>{release=resolve});
  await page.route('**/*.webp*',async route=>{
    if(route.request().resourceType()!=='image')return route.continue();
    await delayed;
    if(/\/(tile(-small)?|valley)\.webp/.test(route.request().url()))return route.abort('failed');
    return route.continue();
  });
  try{
    await page.goto('/games/',{waitUntil:'domcontentloaded'});
    await expect(page.locator('.home-game>svg')).toHaveCount(5);
    await expect(page.locator('.home-game .painting[data-ready=true]')).toHaveCount(0);
    await expect(page.getByTestId('create-room')).toBeInViewport({ratio:.99});
    await expect(page.locator('.scenery')).toHaveCSS('background-image',/url\(.+\)/);
  }finally{release()}
  await expect(page.locator('.home-game .painting[data-ready=true]')).toHaveCount(4);
  await expect(page.getByTestId('home-tile-kingdom').locator('img')).toHaveCSS('opacity','0');
  await page.getByTestId('home-tile-kingdom').click();
  await expect(page.locator('.feature-painting>svg')).toBeVisible();
  await expect(page.locator('.picker-cover svg')).toHaveCount(5);
  await expect(page.getByTestId('host-create-submit')).toBeInViewport();
  await page.getByTestId('choose-seven-horizons').click();
  await expect(page.locator('.feature-painting img[data-ready=true]')).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('losing the graphics context restores the illustrated home screen',async({page})=>{
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/games/');
  const canvas=page.locator('.scenery.live canvas');
  await expect(canvas).toBeVisible({timeout:25_000});
  await canvas.dispatchEvent('webglcontextlost',{cancelable:true});
  await expect(page.locator('.scenery canvas')).toHaveCount(0);
  await expect(page.locator('.landscape')).toHaveCSS('opacity','1');
  await page.getByTestId('join-room').click();
  await expect(page.getByTestId('join-code')).toBeVisible();
  expect(errors).toEqual([]);
});

test('role portraits, developments, loot and monster cards retain local drawings if WebP fails', async ({page}) => {
  const blockPaintings=(route:import('@playwright/test').Route)=>route.request().resourceType()==='image'?route.abort('failed'):route.continue();
  await page.route('**/*-paintings/*.webp*',blockPaintings);
  await page.route('**/loot-card-art/*.webp*',blockPaintings);
  for (const [fixture,entryPoint,expected] of [
    ['/src/new-art-gallery.fixture.tsx','showNewArtGallery',19],
    ['/src/dungeon-gallery.fixture.tsx','showDungeonGallery',168],
  ] as const) {
    await page.goto('/#/host');
    await page.evaluate(async ([path,fn]) => (await import(path))[fn](), [fixture,entryPoint]);
    const art=page.locator('main img[data-art]');
    await expect(art).toHaveCount(expected);
    await expect.poll(()=>art.evaluateAll(nodes=>nodes.every(node =>
      node instanceof HTMLImageElement && node.naturalWidth>0 &&
      (node.currentSrc.includes('.svg') || node.currentSrc.startsWith('data:image/svg'))
    ))).toBe(true);
  }
});

test('the landscape and the canvas board remain visible without WebGL', async ({page}) => {
  await page.addInitScript(() => {
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this: HTMLCanvasElement, type:string, ...rest:unknown[]){
      if (type.includes('webgl')) return null;
      return Reflect.apply(original,this,[type,...rest]);
    } as typeof original;
  });
  const errors: string[]=[];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/games/');
  await expect(page.locator('.scenery canvas')).toBeAttached({timeout:20000});
  await expect(page.locator('.scenery.live')).toHaveCount(0);
  await expect.poll(()=>page.locator('.landscape').evaluate(node=>
    node instanceof HTMLImageElement && node.naturalWidth>0
  )).toBe(true);
  await page.getByTestId('create-room').click();
  await expect(page.getByTestId('host-create-submit')).toBeVisible();
  await page.evaluate(async () => {
    const path='/src/board/road-preview.fixture.tsx';
    (await import(path)).mountRoadFixture('3d');
  });
  const canvas=page.getByTestId('game-board').locator('canvas');
  await expect(canvas).toBeVisible({timeout:25000});
  await expect.poll(()=>canvas.evaluate(node=>node instanceof HTMLCanvasElement && !!node.getContext('2d'))).toBe(true);
  await expect(page.locator('.tk-board__fallback')).toHaveCount(0);
  expect(errors).toEqual([]);
});

import {devices, expect, test, type Page} from '@playwright/test';

const games = ['tile-kingdom', 'loot-betrayal', 'crown-conspiracy', 'island-traders', 'seven-horizons'] as const;
const screens = [{width:320, height:568}, {width:390, height:844}];
const worker = 'http://localhost:8787';

// Keep requests local even if a preview was accidentally built against a public API.
// Report request types and statuses only. Room codes and player hands stay out of logs.
async function observe(page: Page, root: URL, failures: string[]) {
  const scripts: Promise<boolean>[]=[];
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.protocol==='data:' || url.protocol==='blob:' ||
        (url.origin===root.origin && url.pathname.startsWith(root.pathname)) ||
        (url.origin===worker && url.pathname.startsWith('/api/'))) return route.continue();
    failures.push('Unexpected origin or base path for '+route.request().resourceType());
    return route.abort();
  });
  page.on('websocket', socket => {
    if (!socket.url().startsWith('ws://localhost:8787/api/rooms/')) failures.push('Unexpected socket endpoint');
  });
  page.on('pageerror', error => failures.push('Page error: '+error.name));
  page.on('response', response => {
    if (response.status()>=400) failures.push(response.request().resourceType()+' HTTP '+response.status());
    // Include preloaded scripts even if the browser did not evaluate them.
    // Three.js registers this marker regardless of Vite's output chunk names.
    if (response.request().resourceType()==='script' && response.ok()) {
      scripts.push(response.body().then(body=>body.includes('__THREE__'), ()=>{
        failures.push('Could not read a script response');
        return false;
      }));
    }
  });
  page.on('requestfailed', request => {
    if (request.failure()?.errorText!=='net::ERR_ABORTED') failures.push('Failed '+request.resourceType());
  });
  return async ()=>(await Promise.all(scripts)).some(Boolean);
}

async function loaded(page: Page) {
  await expect.poll(()=>page.evaluate(()=>Array.from(document.images).every(image=>image.complete && image.naturalWidth>0))).toBe(true);
}

async function firstMove(game: typeof games[number], host: Page, a: Page, b: Page) {
  switch (game) {
    case 'tile-kingdom': {
      const board=host.getByTestId('game-board');
      await expect(board).toHaveAttribute('data-renderer','three',{timeout:25_000});
      const player=(await host.getByTestId('current-player').innerText())==='Ada'?a:b;
      await expect(player.getByTestId('game-board').locator('canvas')).toBeVisible();
      const spot=player.locator('[data-testid^="placement-"]').first();
      for (let i=0; i<3 && !(await spot.count()); i++) await player.getByTestId('rotate-cw').click();
      await spot.click();
      await player.getByTestId('confirm-tile').click();
      await expect(board).toHaveAttribute('data-tile-count','2');
      break;
    }
    case 'loot-betrayal':
      await expect(host.locator('.dungeon-arena')).toBeVisible();
      await expect(host.locator('.loot-card')).toHaveCount(0);
      for (const phone of [a,b]) await expect(phone.locator('.loot-card')).toHaveCount(3);
      await a.getByTestId('dungeon-open').click();
      // Bob either resolves a monster response or starts the next turn.
      await expect(b.getByTestId('dungeon-pass').or(b.getByTestId('dungeon-open'))).toBeVisible();
      break;
    case 'crown-conspiracy':
      await expect(host.locator('.court-city')).toHaveCount(2);
      await expect(b.locator('.court-role-card')).toHaveCount(0);
      await a.locator('.court-role-card').first().click();
      await a.getByTestId('court-confirm-role').click();
      await expect(a.getByTestId('court-own-role')).toBeVisible();
      await expect(b.locator('.court-role-card')).toHaveCount(5);
      break;
    case 'island-traders':
      await expect(host.getByTestId('island-board')).toBeVisible();
      await expect(host.locator('.isle-stage')).toHaveAttribute('data-renderer','three',{timeout:25_000});
      await expect(host.locator('.isle-number')).toHaveCount(18);
      await a.getByTestId('island-position-0').click();
      await a.getByTestId('island-confirm-position').click();
      await expect(host.locator('.island-host')).toHaveAttribute('data-phase','setup-road');
      await expect(host.locator('.isle-scene canvas')).toHaveAttribute('data-buildings','1');
      await host.getByTestId('isle-view').click();
      await expect(host.locator('.island-map.isometric')).toBeVisible();
      await host.getByTestId('isle-view').click();
      await expect(host.locator('.isle-scene canvas')).toHaveAttribute('data-buildings','1');
      break;
    case 'seven-horizons':
      for (const phone of [a,b]) await expect(phone.locator('.horizon-card')).toHaveCount(5);
      await expect(host.locator('.horizon-card')).toHaveCount(0);
      await a.locator('.horizon-card').first().click();
      await a.getByTestId('horizon-salvage').click();
      await expect(host.getByTestId('horizon-ready-count')).toHaveText('1/2');
      break;
  }
}

for (const game of games) {
  test('Pages build opens a shared room and plays '+game, async ({page:host, browser, baseURL}) => {
    const root=new URL(baseURL!);
    const failures: string[]=[];
    const hostLoadedThree=await observe(host, root, failures);
    await host.goto('./games/');
    await expect(host.locator('script[type="module"][src^="/PartyBoard/assets/"]')).toHaveCount(1);
    await expect(host.locator('.home-game')).toHaveCount(games.length);
    await loaded(host);
    await host.getByTestId('home-'+game).click();
    await expect(host.getByTestId('choose-'+game)).toHaveAttribute('aria-pressed','true');
    await loaded(host);
    await host.getByTestId('host-create-submit').click();
    const code=await host.getByTestId('room-code').innerText();
    await expect(host.getByTestId('lobby-qr')).toBeVisible();
    await loaded(host);
    await host.locator('.lobby-link summary').click();
    const invite=await host.locator('.lobby-link input').inputValue();
    expect(invite===new URL('games/#/join?code='+code, root).href, 'Invite keeps the Pages base path').toBe(true);

    const contexts=await Promise.all(screens.map(viewport=>browser.newContext({
      ...devices['iPhone 13'], viewport, deviceScaleFactor:1, serviceWorkers:'block',
    })));
    try {
      const phones=await Promise.all(contexts.map(c=>c.newPage()));
      const loadedThree=await Promise.all(phones.map(phone=>observe(phone, root, failures)));
      for (const [i,phone] of phones.entries()) {
        await phone.goto(invite);
        expect(await phone.getByTestId('join-code').inputValue()===code).toBe(true);
        await phone.getByTestId('nickname').fill(i?'Bob':'Ada');
        await phone.getByTestId(i?'color-blue':'color-red').click();
        await phone.getByTestId('join-submit').click();
        if(i===0){
          const launch=phone.locator('.mobile-ready').getByTestId('practice-'+game);
          await launch.click();
          const lesson=phone.getByTestId('practice');
          await expect(lesson).toBeVisible();
          for(let step=0;step<3;step++){
            await lesson.getByTestId('lesson-demo').click();
            await expect(lesson.locator('[data-state=success]')).toBeVisible();
            await loaded(phone);
            expect(await lesson.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
            await lesson.getByTestId('lesson-next').click();
          }
          await expect(lesson).toHaveCount(0);
          await expect(launch).toBeFocused();
          await expect(host.getByTestId('lobby-ready-count')).toHaveText('0/1');
        }
        await phone.getByTestId('turn-ready').click();
        await expect(host.getByTestId('lobby-ready-count')).toHaveText((i+1)+'/'+(i+1));
      }
      await host.getByTestId('game-start').click();
      for (const p of [host,...phones]) {
        await expect(p.getByTestId('game-status')).toBeVisible();
        await expect(p.locator('.app')).toHaveAttribute('data-game',game);
        await loaded(p);
      }
      await firstMove(game, host, phones[0], phones[1]);
      for (const [i,phone] of phones.entries()) {
        await loaded(phone);
        expect(await loadedThree[i]()).toBe(false);
        expect(await phone.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(screens[i].width+1);
      }
      await loaded(host);
      if (game==='tile-kingdom') expect(await hostLoadedThree()).toBe(true);
      expect(failures).toEqual([]);
    } finally {
      await Promise.all(contexts.map(c=>c.close()));
    }
  });
}

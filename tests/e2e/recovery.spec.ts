import {test, expect, devices, type Page} from '@playwright/test';
import {ORIGIN, workerReady} from './helpers';

const hand = (page:Page)=>page.locator('.horizon-card').evaluateAll(cards=>
  cards.map(card=>card.getAttribute('data-testid'))
);

async function join(phone:Page, code:string, index:number){
  await phone.goto(ORIGIN+'/#/join?code='+code);
  await phone.getByTestId('nickname').fill(index?'Марк':'Алиса');
  await phone.getByTestId(index?'color-blue':'color-red').click();
  await phone.getByTestId('join-submit').click();
  await expect(phone.getByTestId('room-code')).toHaveText(code);
}

test('a failed match import, tab handoff and a temporary departure preserve the same hand',async({browser,page,request})=>{
  await workerReady(request);
  await page.goto('/#/host?game=seven-horizons');
  await page.getByTestId('host-create-submit').click();
  const code=await page.getByTestId('room-code').innerText();
  await page.getByTestId('settings-short').click();
  await expect(page.getByTestId('settings-short')).toHaveAttribute('aria-pressed','true');

  const contexts=await Promise.all([320,390].map(width=>browser.newContext({
    ...devices['iPhone 13'], viewport:{width,height:width===320?568:844},deviceScaleFactor:1
  })));
  const covers:string[]=[];
  contexts.forEach(context=>context.on('request',req=>{
    if(req.resourceType()==='image'&&/\/covers\/horizon\.webp$/.test(new URL(req.url()).pathname))covers.push(req.url());
  }));
  try{
    const [first,other]=await Promise.all(contexts.map(context=>context.newPage()));
    await other.addInitScript(()=>{
      Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage unavailable','SecurityError')}});
    });
    await join(first,code,0);
    await join(other,code,1);
    await expect(page.getByTestId('room-player')).toHaveCount(2);
    // Simulate an unavailable game chunk while both player bundles load normally.
    await page.route('**/src/Horizon.tsx*',route=>route.abort('failed'));
    await page.getByTestId('game-start').click();
    await expect(page.getByTestId('match-reload')).toBeVisible();
    await expect(first.locator('.horizon-card')).toHaveCount(4);
    const original=await hand(first);
    await page.unroute('**/src/Horizon.tsx*');
    await page.getByTestId('match-reload').click();
    await expect(page.getByTestId('horizon-ready-count')).toHaveText('0/2');
    await expect(page.locator('.horizon-card')).toHaveCount(0);

    // Reopening the same invite in a second tab must not invalidate the active tab.
    const next=await contexts[0].newPage();
    await next.goto(ORIGIN+'/#/join?code='+code);
    await next.getByTestId('resume-room').click();
    await expect(next.locator('.horizon-card')).toHaveCount(4);
    await expect(first.getByTestId('room-ended')).toContainText('другой вкладке');
    await first.getByTestId('room-back').click();
    await expect(first.getByTestId('home-game-list')).toBeVisible();
    await next.reload();
    await expect(next.locator('.horizon-card')).toHaveCount(4);
    expect(await hand(next)).toEqual(original);

    next.once('dialog',dialog=>dialog.accept());
    await next.getByRole('button',{name:'Выйти',exact:true}).click();
    await expect(next.getByTestId('resume-room')).toBeInViewport();
    await expect(next.getByTestId('nickname')).toHaveCount(0);
    await next.getByTestId('resume-room').click();
    await expect(next.locator('.horizon-card')).toHaveCount(4);
    expect(await hand(next)).toEqual(original);
    await next.locator('.horizon-card').first().click();
    await next.getByTestId('horizon-salvage').click();
    await expect(page.getByTestId('horizon-ready-count')).toHaveText('1/2');
    await expect(other.locator('.horizon-card')).toHaveCount(4);
    // The second controller has no persistent storage. Returning within the
    // same document must still work without another join request.
    const privateHand=await hand(other);
    other.once('dialog',dialog=>dialog.accept());
    await other.getByRole('button',{name:'Выйти',exact:true}).click();
    await other.getByTestId('resume-room').click();
    await expect(other.locator('.horizon-card')).toHaveCount(4);
    expect(await hand(other)).toEqual(privateHand);
    expect(covers).toEqual([]);
  }finally{await Promise.all(contexts.map(context=>context.close()))}
});

test('leaving the lobby frees the seat, closing the room returns remaining players to the menu',async({browser,page,request})=>{
  await workerReady(request);
  await page.goto('/#/host?game=loot-betrayal');
  await page.getByTestId('host-create-submit').click();
  const code=await page.getByTestId('room-code').innerText();
  const phone=await browser.newPage({...devices['iPhone 13'],deviceScaleFactor:1});
  try{
    let release!:()=>void;
    const acknowledgement=new Promise<void>(resolve=>{release=resolve});
    await phone.routeWebSocket('**/api/rooms/*/ws',socket=>{
      const server=socket.connectToServer();
      server.onClose(async(code,reason)=>{
        await acknowledgement;
        await socket.close({code,reason});
      });
    });
    await join(phone,code,0);
    phone.once('dialog',dialog=>dialog.accept());
    await phone.getByRole('button',{name:/Выйти/}).click();
    await expect(page.getByTestId('room-player')).toHaveCount(0);
    // The host received the change but this controller has not heard back yet.
    await expect(phone.getByTestId('room-code')).toHaveText(code);
    release();
    await expect(phone.getByTestId('home-game-list')).toBeVisible();
    await join(phone,code,0);
    page.once('dialog',dialog=>dialog.accept());
    await page.getByRole('button',{name:/Выйти/}).click();
    await expect(page.getByTestId('home-game-list')).toBeVisible();
    await expect(phone.getByTestId('room-ended')).toBeVisible();
    await phone.getByTestId('room-back').click();
    await expect(phone.getByTestId('home-game-list')).toBeVisible();
  }finally{await phone.close()}
});

test('join form explains collisions in both languages and keeps the entered name',async({browser,page,request})=>{
  await workerReady(request);
  await page.goto('/#/host?game=seven-horizons');
  await page.getByTestId('host-create-submit').click();
  const code=await page.getByTestId('room-code').innerText();
  const first=await browser.newPage({...devices['iPhone 13']});
  const second=await browser.newPage({...devices['iPhone 13'],viewport:{width:320,height:568}});
  try{
    await join(first,code,0);
    await second.goto(ORIGIN+'/#/join?code=AB01');
    const submit=second.getByTestId('join-submit');
    const feedback=second.getByRole('alert');
    await second.getByTestId('nickname').fill('Алиса');
    await expect(submit).toBeDisabled();
    await expect(feedback).toContainText('I, O, 0');
    await second.getByTestId('join-code').fill(code);
    await second.getByTestId('color-red').click();
    await submit.click();
    await expect(feedback).toContainText('цвет уже занят');
    await expect(submit).toBeInViewport({ratio:0.98});
    await second.locator('.language').click();
    await expect(feedback).toContainText('color is taken');
    await second.getByTestId('color-blue').click();
    await expect(feedback).toHaveCount(0);
    await submit.click();
    await expect(feedback).toContainText('name is taken');
    await expect(second.getByTestId('nickname')).toHaveValue('Алиса');
    await second.getByTestId('nickname').fill('Вера');
    await submit.click();
    await expect(page.getByTestId('room-player')).toHaveCount(2);
    await expect(second.getByTestId('room-code')).toHaveText(code);
  }finally{await first.close();await second.close()}
});

test('an unreachable saved room stops retrying and reconnects on demand',async({page,request})=>{
  await workerReady(request);
  await page.goto('/#/host');
  await page.getByTestId('host-create-submit').click();
  const code=await page.getByTestId('room-code').innerText();
  let attempts=0,unreachable=true;
  await page.routeWebSocket('**/api/rooms/*/ws',socket=>{
    attempts++;
    if(unreachable)void socket.close();
    else socket.connectToServer();
  });
  await page.reload();
  const retry=page.getByTestId('room-retry');
  await expect(retry).toBeVisible();
  expect(attempts).toBe(3);
  unreachable=false;
  await retry.click();
  await expect(page.getByTestId('room-code')).toHaveText(code);
  expect(attempts).toBe(4);
});

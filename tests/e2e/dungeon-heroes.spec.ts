import {test,expect,devices} from '@playwright/test';
import {ORIGIN,workerReady} from './helpers';

test('eight heroes choose unique portraits in the lobby and retain them in the match and after tab handoff',async({browser,page,request})=>{
 await workerReady(request);
 await page.goto('/#/host?game=loot-betrayal');
 await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText();
 const colors=['red','blue','green','yellow','purple','orange','pink','cyan'];
 const contexts=await Promise.all(colors.map(()=>browser.newContext({...devices['iPhone 13'],viewport:{width:320,height:568},deviceScaleFactor:1})));
 try{
  const phones=await Promise.all(contexts.map(c=>c.newPage()));
  for(const [i,p] of phones.entries()){
   await p.goto(ORIGIN+'/#/join?code='+code);
   await p.getByTestId('nickname').fill('Hero '+i);
   await p.getByTestId('color-'+colors[i]).click();
   await p.getByTestId('join-submit').click();
   await expect(p.getByTestId('dungeon-hero-picker')).toBeVisible();await expect(p.getByTestId('dungeon-hero-toggle')).toBeInViewport();await expect(p.getByTestId('turn-ready')).toBeInViewport();
  }
  await expect(page.getByTestId('room-player')).toHaveCount(8);
  const roster=page.locator('[data-testid="room-player"] img[data-dungeon-hero]');
  await expect(roster).toHaveCount(8);
  expect(new Set(await roster.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-dungeon-hero')))).size).toBe(8);
  const p=phones[0],q=phones[1];
  await p.getByTestId('dungeon-hero-toggle').click();
  const choices=p.locator('.hero-picker-choice');
  await expect(choices).toHaveCount(12);
  await expect.poll(()=>choices.locator('img').evaluateAll(nodes=>nodes.every(n=>(n as HTMLImageElement).complete&&(n as HTMLImageElement).naturalWidth>0))).toBe(true);
  expect(new Set(await choices.locator('img').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src')))).size).toBe(12);
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  await p.getByTestId('turn-ready').click();await expect(p.getByTestId('turn-ready')).toHaveAttribute('aria-pressed','true');
  await p.getByTestId('dungeon-hero-pirate').click();
  await expect(p.getByTestId('dungeon-hero-preview').locator('img')).toHaveAttribute('data-dungeon-hero','pirate');
  await expect(p.getByTestId('turn-ready')).toHaveAttribute('aria-pressed','false');
  await q.getByTestId('dungeon-hero-toggle').click();await expect(q.getByTestId('dungeon-hero-pirate')).toBeDisabled();
  await expect(page.getByTestId('room-player').first().locator('img')).toHaveAttribute('data-dungeon-hero','pirate');
  await p.getByTestId('dungeon-hero-toggle').click();await expect(p.getByTestId('dungeon-hero-pirate')).toHaveAttribute('aria-pressed','true');await p.getByTestId('dungeon-hero-picker').screenshot({path:'test-results/dungeon-heroes-picker.jpg',type:'jpeg',quality:90});
  await page.screenshot({path:'test-results/dungeon-heroes-lobby.jpg',type:'jpeg',quality:90});
  const next=await contexts[0].newPage();await next.goto(ORIGIN+'/#/join?code='+code);await next.getByTestId('resume-room').click();
  await expect(next.getByTestId('dungeon-hero-preview').locator('img')).toHaveAttribute('data-dungeon-hero','pirate');
  await page.getByTestId('game-start').click();
  await expect(page.locator('.vault-banner>img[data-dungeon-hero]')).toHaveAttribute('data-dungeon-hero','pirate');
  await expect(next.locator('.phone-stats img[data-dungeon-hero]')).toHaveAttribute('data-dungeon-hero','pirate');
  await expect(next.getByTestId('dungeon-hero-picker')).toHaveCount(0);
  await expect(page.locator('.dungeon-roster img[data-dungeon-hero]')).toHaveCount(8);
  await page.screenshot({path:'test-results/dungeon-heroes-match.jpg',type:'jpeg',quality:90});
  // A real turn shows the chosen portrait in the playing actor's chronology and battle when a monster is encountered.
  await next.getByTestId('dungeon-open').click();
  await expect(page.locator('.dungeon-log-entry').first().locator('img[data-dungeon-hero]')).toHaveAttribute('data-dungeon-hero','pirate');
  if(await page.locator('.hero-piece').count()){
   await expect(page.locator('.hero-piece>img[data-dungeon-hero]')).toHaveAttribute('data-dungeon-hero','pirate');
   await expect(next.locator('.phone-battle>img[data-dungeon-hero]')).toHaveAttribute('data-dungeon-hero','pirate');
  }
 }finally{await Promise.all(contexts.map(c=>c.close()))}
});

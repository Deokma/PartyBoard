import {test,expect,devices} from '@playwright/test';
import {workerReady,API,ORIGIN,joinRoom,connect,accepted,state,sync,sendAction,messages} from './helpers';
import type {PublicHorizon} from '../../packages/games/seven-horizons/src/index';
test('same-revision simultaneous draft is accepted; stale round and foreign cards are rejected',async({page,request})=>{
 await workerReady(request);await page.goto('/package.json');
 const response=await request.post(API+'/api/rooms',{headers:{Origin:ORIGIN},data:{language:'en',gameId:'seven-horizons'}});expect(response.ok()).toBe(true);const h=await response.json();
 const a=await joinRoom(request,h.code,'Alice','red'),b=await joinRoom(request,h.code,'Bob','blue');
 await connect(page,'h',h);await connect(page,'a',a);await connect(page,'b',b);
 await expect.poll(async()=>(await state(page,'h')).players.filter(p=>p.connected).length).toBe(2);
 const snapshot=await accepted(page,'h',{type:'START_GAME'}),revision=snapshot.revision;
 await sync(page,'a',revision);await sync(page,'b',revision);
 const read=async(key:string)=>(await state(page,key)).game as unknown as PublicHorizon;
 const ga=await read('a'),gb=await read('b'),gh=await read('h');
 expect(gh.private).toBeNull();expect(ga.private!.hand.some(x=>x.id===gb.private!.hand[0].id)).toBe(false);
 const choose=(g:PublicHorizon,id=g.private!.hand[0].id)=>({type:'HORIZON_CHOOSE',cardId:id,mode:'salvage',era:g.era,round:g.round,draftId:g.draftId});
 const foreign=await sendAction(page,'a',revision,choose(ga,gb.private!.hand[0].id));await expect.poll(async()=>(await messages(page,'a')).some(m=>m.type==='ERROR'&&m.id===foreign)).toBe(true);
 await sendAction(page,'b',revision,choose(gb));await expect.poll(async()=>(await read('h')).players.find(p=>p.id===b.id)?.ready).toBe(true);
 const intermediate=await read('h');expect(intermediate.events).toHaveLength(0);expect(JSON.stringify(intermediate)).not.toContain(gb.private!.hand[0].id);
 await sendAction(page,'a',revision,choose(ga));await expect.poll(async()=>(await read('h')).round).toBe(2);
 const stale=await sendAction(page,'b',revision,choose(gb));await expect.poll(async()=>(await messages(page,'b')).some(m=>m.type==='ERROR'&&m.id===stale)).toBe(true);
 expect((await read('h')).events).toHaveLength(2);
});
test('two mobile controllers finish all three eras and review civilization scores',async({page,browser,request})=>{
 await workerReady(request);await page.setViewportSize({width:1280,height:720});await page.goto('/#/host?game=seven-horizons');
 await expect(page.getByTestId('choose-seven-horizons')).toHaveAttribute('aria-pressed','true');await page.getByTestId('host-create-submit').click();
 const code=await page.getByTestId('room-code').innerText(),contexts=await Promise.all([browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'}),browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'})]);
 try{
 const phones=await Promise.all(contexts.map(c=>c.newPage()));
 for(let i=0;i<2;i++){const p=phones[i];await p.goto('http://localhost:5173/#/join?code='+code);await p.getByTestId('nickname').fill(i?'Bob':'Alice');await p.getByTestId(i?'color-blue':'color-red').click();await p.getByTestId('join-submit').click();await expect(p.getByTestId('room-code')).toHaveText(code)}
 await expect(page.getByTestId('room-player')).toHaveCount(2);await page.getByTestId('settings-short').click();await page.getByTestId('game-start').click();
 await expect(phones[0].locator('.horizon-card')).toHaveCount(4);await expect(phones[1].locator('.horizon-card')).toHaveCount(4);await expect(page.locator('.horizon-card')).toHaveCount(0);
 await phones[0].screenshot({path:'test-results/horizon-phone.jpg',type:'jpeg',quality:90});
 expect(await phones[0].evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
 for(let round=0;round<9;round++){
  const label=await page.getByTestId('horizon-round').innerText();
  for(const p of phones){await p.locator('.horizon-card:enabled').first().click()}
  await Promise.all(phones.map(async p=>{const build=p.getByTestId('horizon-build');if(await build.isEnabled())await build.click();else await p.getByTestId('horizon-salvage').click()}));
  if(round<8){await expect(page.getByTestId('horizon-round')).not.toHaveText(label);await expect(phones[0].locator('.horizon-card:enabled').first()).toBeVisible();await expect(phones[1].locator('.horizon-card:enabled').first()).toBeVisible();}
  if(round===4){await page.waitForTimeout(400);await page.screenshot({path:'test-results/horizon-host.jpg',type:'jpeg',quality:90});}
 }
 await expect(page.locator('.horizon-results')).toBeVisible();await expect(phones[0].locator('.horizon-results')).toBeVisible();
 await page.screenshot({path:'test-results/horizon-results.jpg',type:'jpeg',quality:90});await page.getByTestId('horizon-review').click();await expect(page.locator('.horizon-city')).toHaveCount(2);
 }finally{await Promise.all(contexts.map(c=>c.close()))}
});

test('shared draft clock survives choices and pause, then resolves all unchosen seats together',async({page,request})=>{
 await workerReady(request);await page.goto('/package.json');
 const response=await request.post(API+'/api/rooms',{headers:{Origin:ORIGIN},data:{language:'en',gameId:'seven-horizons'}});
 expect(response.ok()).toBe(true);const host=await response.json();
 const a=await joinRoom(request,host.code,'Alice','red'),b=await joinRoom(request,host.code,'Bob','blue'),c=await joinRoom(request,host.code,'Carol','green');
 await connect(page,'h',host);await connect(page,'a',a);await connect(page,'b',b);await connect(page,'c',c);
 await expect.poll(async()=>(await state(page,'h')).players.filter(p=>p.connected).length).toBe(3);
 await accepted(page,'h',{type:'SETTINGS',short:true,timerSeconds:10});
 const first=await accepted(page,'h',{type:'START_GAME'});
 const deadlineOf=(s:unknown)=>(s as {deadline:number|null}).deadline;
 const deadline=deadlineOf(first)!;expect(deadline-Date.now()).toBeGreaterThan(7000);
 await sync(page,'a',first.revision);
 const mine=(await state(page,'a')).game as unknown as PublicHorizon;
 const id=mine.private!.hand[0].id;
 await page.waitForTimeout(1100);
 await sendAction(page,'a',first.revision,{type:'HORIZON_CHOOSE',cardId:id,mode:'salvage',draftId:mine.draftId,era:mine.era,round:mine.round});
 await expect.poll(async()=>((await state(page,'h')).game as unknown as PublicHorizon).players.filter(p=>p.ready).length).toBe(1);
 expect(deadlineOf(await state(page,'h'))).toBe(deadline);
 const paused=await accepted(page,'h',{type:'PAUSE'});expect(paused.paused).toBe(true);expect(deadlineOf(paused)).toBeNull();
 await page.waitForTimeout(1500);
 const resumed=await accepted(page,'h',{type:'RESUME'});
 expect(resumed.paused).toBe(false);const resumedDeadline=deadlineOf(resumed)!;
 expect(resumedDeadline).toBeGreaterThan(deadline+850);expect(resumedDeadline).toBeLessThan(deadline+3500);
 const after=async()=> (await state(page,'h')).game as unknown as PublicHorizon;
 await expect.poll(async()=>(await after()).round,{timeout:16000}).toBe(2);
 const resolved=await after();expect(resolved.events).toHaveLength(3);
 expect(resolved.events.find(e=>e.player===a.id)).toMatchObject({card:{id},mode:'salvage'});
 expect(resolved.players.every(p=>!p.ready)).toBe(true);
 expect(deadlineOf(await state(page,'h'))!).toBeGreaterThan(resumedDeadline+6000);
 const old=await sendAction(page,'a',first.revision,{type:'HORIZON_CHOOSE',cardId:id,mode:'salvage',draftId:mine.draftId,era:1,round:1});
 await expect.poll(async()=>(await messages(page,'a')).some(m=>m.type==='ERROR'&&m.id===old)).toBe(true);
});

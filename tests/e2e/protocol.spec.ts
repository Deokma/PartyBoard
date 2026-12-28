import { test, expect } from '@playwright/test';
import { createRoom,joinRoom,connect,accepted,sendAction,sendRaw,sync,state,messages,closeSocket,workerReady } from './helpers';

test.beforeEach(async({request,page})=>{
  await workerReady(request);
  // Load a real static resource on the Vite origin, without the app's HMR client.
  await page.goto('/package.json');
});

test('isolated rooms, authorization, duplicate actions, invalid messages and reconnect',async({request,page})=>{
  const first=await createRoom(request),second=await createRoom(request);
  expect(first.code).not.toBe(second.code);
  await connect(page,'host',first); await connect(page,'other',second);
  const a=await joinRoom(request,first.code,'Alice','red');
  await connect(page,'alice',a);
  await expect.poll(async()=>(await state(page,'host')).players.length).toBe(1);
  expect((await state(page,'other')).players).toEqual([]);

  const before=await state(page,'alice');
  const unauthorized=await sendAction(page,'alice',before.revision,{type:'START_GAME'});
  await expect.poll(async()=>(await messages(page,'alice')).some(m=>m.type==='ERROR'&&m.id===unauthorized)).toBe(true);
  expect((await state(page,'host')).status).toBe('LOBBY');

  const errors=(await messages(page,'alice')).filter(m=>m.type==='ERROR').length;
  await sendRaw(page,'alice','not json');
  await expect.poll(async()=>(await messages(page,'alice')).filter(m=>m.type==='ERROR').length).toBeGreaterThan(errors);
  const b=await joinRoom(request,first.code,'Bob','blue'); await connect(page,'bob',b);
  await expect.poll(async()=>(await state(page,'host')).players.filter(p=>p.connected).length).toBe(2);

  await sync(page,'alice',(await state(page,'host')).revision);
  const readyBefore=await state(page,'alice');
  const id=await sendAction(page,'alice',readyBefore.revision,{type:'READY',ready:true});
  await expect.poll(async()=>(await state(page,'alice')).players.find(p=>p.id===a.id)?.ready).toBe(true);
  const readyRevision=(await state(page,'alice')).revision;
  const count=(await messages(page,'alice')).length;
  await sendAction(page,'alice',readyBefore.revision,{type:'READY',ready:true},id);
  await expect.poll(async()=>(await messages(page,'alice')).length).toBeGreaterThan(count);
  expect((await state(page,'alice')).revision).toBe(readyRevision);
  await sync(page,'host',readyRevision);
  await sync(page,'bob',readyRevision);
  let snapshot=await accepted(page,'bob',{type:'READY',ready:true});
  await sync(page,'host',snapshot.revision);
  snapshot=await accepted(page,'host',{type:'START_GAME'});
  expect(snapshot.status).toBe('IN_GAME');
  expect(snapshot.game?.board.length).toBeGreaterThanOrEqual(1);
  expect(snapshot.game?.players.length).toBe(2);
  const wire=JSON.stringify(await messages(page,'host'));
  for(const s of [first,a,b])expect(wire).not.toContain(s.token);
  expect(snapshot.game).not.toHaveProperty('deck');

  // A legal-looking move submitted by the wrong player cannot win a concurrent race.
  const active=snapshot.game!.currentPlayer===a.id?'alice':'bob';
  const inactive=active==='alice'?'bob':'alice';
  const revision=snapshot.revision;
  await sync(page,active,revision); await sync(page,inactive,revision);
  const illegal=await sendAction(page,active,revision,{type:'PLACE_TILE',x:0,y:0,rotation:0});
  await expect.poll(async()=>(await messages(page,active)).some(m=>m.type==='ERROR'&&m.id===illegal)).toBe(true);
  expect((await state(page,active)).revision).toBe(revision);
  const legal=snapshot.game!.legalPlacements[0];
  const [rejected]=await Promise.all([
    sendAction(page,inactive,revision,{type:'PLACE_TILE',...legal}),
    sendAction(page,active,revision,{type:'PLACE_TILE',...legal}),
  ]);
  await expect.poll(async()=>(await messages(page,inactive)).some(m=>m.type==='ERROR'&&m.id===rejected)).toBe(true);
  await expect.poll(async()=>(await state(page,'host')).game!.board.length).toBe(snapshot.game!.board.length+1);
  snapshot=await state(page,'host');
  await sync(page,'alice',snapshot.revision);
  await closeSocket(page,'alice');
  await expect.poll(async()=>(await state(page,'host')).players.find(p=>p.id===a.id)?.connected).toBe(false);
  await connect(page,'alice-restored',a);
  expect((await state(page,'alice-restored')).game?.board).toEqual(snapshot.game!.board);
  expect((await state(page,'alice-restored')).players.find(p=>p.id===a.id)?.connected).toBe(true);
  expect((await state(page,'other')).status).toBe('LOBBY');
  expect((await state(page,'other')).game).toBeNull();

  const actor=active==='alice'?'alice-restored':'bob';
  const afterReconnect=await state(page,'host');
  await sync(page,actor,afterReconnect.revision);
  expect(afterReconnect.game?.phase).toBe('meeple');
  const complete=await accepted(page,actor,{type:'SKIP_MEEPLE'});
  expect(complete.game?.phase).toBe('tile');
  expect(complete.game?.currentPlayer).toBe(active==='alice'?b.id:a.id);
  const extra=await sendAction(page,actor,complete.revision,{type:'END_TURN'});
  await expect.poll(async()=>(await messages(page,actor)).some(m=>m.type==='ERROR'&&m.id===extra)).toBe(true);
  expect((await state(page,actor)).revision).toBe(complete.revision);
});

test('an authoritative standard match terminates through real WebSockets',async({request,page},testInfo)=>{
  const host=await createRoom(request);
  const a=await joinRoom(request,host.code,'Anna','red'),b=await joinRoom(request,host.code,'Boris','blue');
  await connect(page,'host',host); await connect(page,'a',a); await connect(page,'b',b);
  await expect.poll(async()=>(await state(page,'host')).players.filter(p=>p.connected).length).toBe(2);
  let latest=await state(page,'host');
  for(const name of ['a','b']){await sync(page,name,latest.revision);latest=await accepted(page,name,{type:'READY',ready:true});}
  await sync(page,'host',latest.revision);
  let snapshot=await accepted(page,'host',{type:'START_GAME'});
  const start=Date.now(); let actions=0,seed=0x1234abcd;
  function pick(count:number){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%count;}

  while(snapshot.status!=='FINISHED'&&actions<144){
    const game=snapshot.game!; expect(game).toBeTruthy();
    expect(game.board.length).toBeLessThanOrEqual(72);
    expect(new Set(game.board.map(tile=>tile.x+','+tile.y)).size).toBe(game.board.length);
    for(const p of game.players){
      expect(p.meeples).toBeGreaterThanOrEqual(0);expect(p.meeples).toBeLessThanOrEqual(7);expect(p.score).toBeGreaterThanOrEqual(0);
    }
    const key=game.currentPlayer===a.id?'a':'b';
    await sync(page,key,snapshot.revision);
    if(game.phase==='tile'){
      expect(game.legalPlacements.length).toBeGreaterThan(0);
      snapshot=await accepted(page,key,{type:'PLACE_TILE',...game.legalPlacements[pick(game.legalPlacements.length)]});
    }else if(game.phase==='meeple'){
      snapshot=await accepted(page,key,game.meepleOptions.length&&pick(2)===0
        ?{type:'PLACE_MEEPLE',featureId:game.meepleOptions[pick(game.meepleOptions.length)]}:{type:'SKIP_MEEPLE'});
    }else if(game.phase==='end'){throw new Error("Turn must finish without END_TURN");
      // Legacy end phase must never be reached in a new game.
    }else{throw new Error('Unexpected non-final phase: '+game.phase);}
    // Every meeple decision ends the turn immediately, and a tile either
    // opens a legal claim phase or hands over to exactly the next player.
    const expectedNext=game.currentPlayer===a.id?b.id:a.id;
    if(snapshot.status!=='FINISHED') {
      expect(snapshot.game?.phase).toMatch(/^(tile|meeple)$/);
      if(game.phase==='meeple'||snapshot.game?.phase==='tile'){
        expect(snapshot.game?.currentPlayer).toBe(expectedNext);
        expect(snapshot.game?.phase).toBe('tile');
      }else{
        expect(snapshot.game?.currentPlayer).toBe(game.currentPlayer);
        expect(snapshot.game?.meepleOptions.length).toBeGreaterThan(0);
      }
    }
    actions++;
    await page.waitForTimeout(280);
  }
  expect(snapshot.status).toBe('FINISHED');expect(snapshot.game?.phase).toBe('finished');
  expect(snapshot.game?.remaining).toBe(0);
  expect(actions).toBeLessThan(144);
  await sync(page,'host',snapshot.revision);
  const {serverTime:hostTime,...hostState}=await state(page,'host');
  const {serverTime:finalTime,...finalState}=snapshot;
  expect(hostTime).toEqual(expect.any(Number));
  expect(finalTime).toEqual(expect.any(Number));
  expect(hostState).toEqual(finalState);
  await testInfo.attach('local-match-measurement',{body:JSON.stringify({actions,elapsedMs:Date.now()-start,final:snapshot},null,2),contentType:'application/json'});
});

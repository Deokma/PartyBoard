import {test,expect,devices} from '@playwright/test';
import {workerReady,createRoom,joinRoom,connect,accepted,sync,state} from './helpers';
import type {PublicGame} from '../../packages/games/tile-kingdom/src/index';
test('finished match review reconciles real scores and highlights features on both displays',async({request,page,browser})=>{
 await workerReady(request);await page.goto('/package.json');
 const host=await createRoom(request),a=await joinRoom(request,host.code,'Alice','red'),b=await joinRoom(request,host.code,'Bob','blue');
 await connect(page,'h',host);await connect(page,'a',a);await connect(page,'b',b);
 await expect.poll(async()=>(await state(page,'h')).players.filter(p=>p.connected).length).toBe(2);
 let snapshot=await accepted(page,'h',{type:'SETTINGS',short:true});snapshot=await accepted(page,'h',{type:'START_GAME'});
 let actions=0;
 while(snapshot.status!=='FINISHED'&&actions++<74){
   const g=snapshot.game!,key=g.currentPlayer===a.id?'a':'b';await sync(page,key,snapshot.revision);
   if(g.phase==='tile'){
     const p=[...g.legalPlacements].sort((a,b)=>Math.abs(a.x)+Math.abs(a.y)-Math.abs(b.x)-Math.abs(b.y))[0];
     snapshot=await accepted(page,key,{type:'PLACE_TILE',...p});
   }else if(g.phase==='meeple'){
     snapshot=await accepted(page,key,{type:'PLACE_MEEPLE',featureId:g.meepleOptions[0]});
   }else throw Error('Unexpected game phase: '+g.phase);
   await page.waitForTimeout(300);
 }
 expect(snapshot.status).toBe('FINISHED');
 const final=snapshot.game as unknown as PublicGame;
 expect(final.scoreLedger?.length).toBeGreaterThan(0);
 for(const player of final.players){
   const awards=final.scoreLedger!.flatMap(e=>e.awards).filter(a=>a.player===player.id);
   expect(awards.reduce((sum,a)=>sum+a.points,0)).toEqual(player.score);
 }
 await page.evaluate(session=>localStorage.setItem('partyboard.session.host.'+session.code,JSON.stringify(session)),host);
 await page.goto('/#/room/'+host.code);
 await page.getByTestId('open-score-review').click();await expect(page.getByTestId('score-review')).toBeVisible();
 const board=page.getByTestId('game-board');await expect(board).toHaveAttribute('data-renderer','three',{timeout:25000});
 await expect(page.getByTestId('review-total')).toHaveText(String(final.players.reduce((s,p)=>s+p.score,0)));
 const award=final.scoreLedger!.find(e=>e.featurePoints>0)??final.scoreLedger![0];
 await page.getByTestId('review-event-'+award.sequence).click();
 await expect(page.getByTestId('review-formula')).toContainText('= '+award.featurePoints);
 await expect(board).toHaveAttribute('data-score-highlight-count',String(award.nodes.length));
 await page.screenshot({path:'test-results/review-host.jpg',type:'jpeg',quality:90});
 await page.getByTestId('review-player').selectOption(a.id);
 await expect(page.getByTestId('review-total')).toHaveText(String(final.players.find(p=>p.id===a.id)!.score));
 await expect(board).toHaveAttribute('data-score-highlight-count','0');
 await page.getByTestId('review-results').click();await expect(page.getByTestId('open-score-review')).toBeVisible();
 const ctx=await browser.newContext({...devices['iPhone 13'],defaultBrowserType:'chromium'});
 try{
  await ctx.addInitScript(session=>localStorage.setItem('partyboard.session.player.'+session.code,JSON.stringify(session)),a);
  const phone=await ctx.newPage();await phone.goto('http://localhost:5173/#/play/'+a.code);
  await phone.getByTestId('open-score-review').click();
  await expect(phone.getByTestId('review-total')).toHaveText(String(final.players.find(p=>p.id===a.id)!.score));
  await phone.getByTestId('review-player').selectOption('all');await phone.getByTestId('review-event-'+award.sequence).click();
  await expect(phone.getByTestId('game-board')).toHaveAttribute('data-score-highlight-count',String(award.nodes.length));
  expect(await phone.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2)).toBe(true);
  await phone.getByTestId('review-formula').scrollIntoViewIfNeeded();
  await phone.screenshot({path:'test-results/review-phone.jpg',type:'jpeg',quality:90});
 } finally {await ctx.close()}
});

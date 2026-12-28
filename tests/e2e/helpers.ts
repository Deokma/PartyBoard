import { expect, type APIRequestContext, type Page } from '@playwright/test';
export const API = 'http://localhost:8787';
export const ORIGIN = 'http://localhost:5173';
export interface Session { code:string; token:string; role:'host'|'player'; id:string; }
export type Action = { type:string; [key:string]:unknown };
export interface Position { x:number; y:number; rotation:number }
export interface GameSnapshot {
  board:{x:number;y:number;tileId:string;rotation:number}[];
  players:{id:string;score:number;meeples:number}[];
  currentPlayer:string;
  phase:'tile'|'meeple'|'end'|'finished';
  currentTile:string|null;
  remaining:number;
  legalPlacements:Position[];
  meepleOptions:string[];
}
export interface RoomSnapshot {
  code:string; status:'LOBBY'|'IN_GAME'|'FINISHED'|'CLOSED'; revision:number;
  players:{id:string;nickname:string;color:string;connected:boolean;ready:boolean}[];
  game:GameSnapshot|null; paused:boolean; serverTime?:number;
}
export type Incoming = { v:number;type:string;state?:RoomSnapshot;message?:string;id?:string };
declare global {
  interface Window { partyTestSockets?:Record<string,{socket:WebSocket;messages:Incoming[]}> }
}
export async function workerReady(request:APIRequestContext) {
  await expect.poll(async () => {
    try { return (await request.get(API+'/')).status(); } catch { return 0; }
  }, {timeout:60_000}).not.toBe(0);
}
export async function createRoom(request:APIRequestContext):Promise<Session> {
  const response=await request.post(API+'/api/rooms',{
    headers:{Origin:ORIGIN},data:{language:'en'},
  });
  expect(response.ok(),await response.text()).toBeTruthy();
  const result=await response.json() as Session;
  expect(result.code).toMatch(/^[A-Z0-9]{4}$/);
  expect(result.token).toBeTruthy(); expect(result.role).toBe('host'); expect(result.id).toBeTruthy();
  return result;
}
export async function joinRoom(request:APIRequestContext,code:string,nickname:string,color:string):Promise<Session> {
  const response=await request.post(API+'/api/rooms/'+code+'/join',{
    headers:{Origin:ORIGIN},data:{nickname,color},
  });
  expect(response.ok(),await response.text()).toBeTruthy();
  const result=await response.json() as Session;
  expect(result.code).toBe(code);expect(result.token).toBeTruthy();expect(result.role).toBe('player');
  return result;
}
export async function connect(page:Page,key:string,session:Session) {
  await page.evaluate(({key,session,api})=>{
    window.partyTestSockets??={};
    const socket=new WebSocket(api.replace(/^http/,'ws')+'/api/rooms/'+session.code+'/ws');
    const messages:Incoming[]=[];
    window.partyTestSockets[key]={socket,messages};
    socket.onopen=()=>socket.send(JSON.stringify({v:1,type:'AUTH',token:session.token}));
    socket.onmessage=event=>{if(typeof event.data==='string')messages.push(JSON.parse(event.data));};
  },{key,session,api:API});
  await expect.poll(async()=>!!await getState(page,key)).toBe(true);
}
export async function getState(page:Page,key:string):Promise<RoomSnapshot|undefined> {
  return page.evaluate(key=>{
    const messages=window.partyTestSockets?.[key]?.messages??[];
    for(let i=messages.length-1;i>=0;i--){
      const msg=messages[i]; if(msg.type==='STATE'&&msg.state)return msg.state;
    }
  },key);
}
export async function state(page:Page,key:string):Promise<RoomSnapshot> {
  const snapshot=await getState(page,key);
  expect(snapshot,'missing STATE message on '+key).toBeDefined();
  return snapshot!;
}
export async function messages(page:Page,key:string):Promise<Incoming[]> {
  return page.evaluate(key=>window.partyTestSockets?.[key]?.messages??[],key);
}
export async function sendRaw(page:Page,key:string,content:string) {
  await page.evaluate(({key,content})=>window.partyTestSockets![key].socket.send(content),{key,content});
}
export async function sendAction(page:Page,key:string,revision:number,action:Action,id=crypto.randomUUID()) {
  await sendRaw(page,key,JSON.stringify({v:1,type:'ACTION',id,revision,action}));
  return id;
}
export async function accepted(page:Page,key:string,action:Action):Promise<RoomSnapshot> {
  const before=await state(page,key);
  const id=await sendAction(page,key,before.revision,action);
  await expect.poll(async()=>{
    const error=await page.evaluate(({key,id})=>window.partyTestSockets?.[key]?.messages.find(msg=>msg.type==='ERROR'&&msg.id===id),{key,id});
    if(error)return 'error: '+error.message;
    return (await state(page,key)).revision>before.revision?'accepted':'waiting';
  }, {intervals:[20,50,100,200]}).toBe('accepted');
  return state(page,key);
}
export async function sync(page:Page,key:string,revision:number) {
  await expect.poll(async()=>(await getState(page,key))?.revision??-1,{intervals:[20,50,100,200]}).toBeGreaterThanOrEqual(revision);
}
export async function closeSocket(page:Page,key:string) {
  await page.evaluate(key=>window.partyTestSockets![key].socket.close(),key);
}

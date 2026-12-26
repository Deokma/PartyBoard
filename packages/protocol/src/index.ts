/** Versioned, shared PartyBoard wire protocol. All client input remains untrusted. */
export const VERSION = 1 as const;
export type Language = 'ru' | 'en';
export type Role = 'host' | 'player';
export interface Session {code:string; token:string; role:Role; id:string}
export interface Player {id:string; nickname:string; color:string; connected:boolean; ready:boolean}
export interface RoomSettings {short:boolean; timerSeconds:number; assistance:boolean; simplified?:boolean}
export interface RoomState<Game=unknown> {
  code:string; status:'LOBBY'|'IN_GAME'|'FINISHED'|'CLOSED'; revision:number;
  players:Player[]; settings:RoomSettings; game:Game|null; paused:boolean; deadline:number|null;
}
export type Action =
 | {type:'START_GAME'|'PAUSE'|'RESUME'|'RESET'|'SKIP_MEEPLE'|'END_TURN'|'LEAVE'|'REQUEST_STATE'}
 | {type:'KICK';playerId:string}
 | {type:'READY';ready?:boolean}
 | ({type:'SETTINGS';settings?:Partial<RoomSettings>} & Partial<RoomSettings>)
 | {type:'PLACE_TILE';x:number;y:number;rotation:number}
 | {type:'PLACE_MEEPLE';featureId:string};
export type ClientMessage = {v:1;type:'AUTH';token:string} | {v:1;type:'ACTION';id:string;revision:number;action:Action};
export type ServerMessage<Game=unknown> = {v:1;type:'STATE';state:RoomState<Game>} | {v:1;type:'ERROR';message:string;id?:string};
const simple = new Set(['START_GAME','PAUSE','RESUME','RESET','SKIP_MEEPLE','END_TURN','LEAVE','REQUEST_STATE']);
function record(v:unknown): v is Record<string,unknown> {return typeof v==='object'&&v!==null&&!Array.isArray(v)}
function str(v:unknown,max:number):v is string {return typeof v==='string'&&v.length>0&&v.length<=max}
function integer(v:unknown,min:number,max:number):v is number {return typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max}
function settings(v:unknown):boolean {return record(v)&&Object.entries(v).every(([k,x])=>k==='timerSeconds'?integer(x,0,600):['short','assistance','simplified'].includes(k)&&typeof x==='boolean')}
export function parseClientMessage(input:unknown):ClientMessage {
  if(!record(input)||input.v!==1)throw Error('Invalid protocol version');
  if(input.type==='AUTH'&&str(input.token,200))return {v:1,type:'AUTH',token:input.token};
  if(input.type!=='ACTION'||!str(input.id,96)||!integer(input.revision,0,Number.MAX_SAFE_INTEGER)||!record(input.action))throw Error('Invalid message');
  const a=input.action; let action:Action;
  if(typeof a.type==='string'&&simple.has(a.type))action={type:a.type} as Action;
  else if(a.type==='PLACE_TILE'&&integer(a.x,-72,72)&&integer(a.y,-72,72)&&integer(a.rotation,0,3)) action={type:a.type,x:a.x,y:a.y,rotation:a.rotation};
  else if(a.type==='PLACE_MEEPLE'&&str(a.featureId,64))action={type:a.type,featureId:a.featureId};
  else if(a.type==='KICK'&&str(a.playerId,96))action={type:a.type,playerId:a.playerId};
  else if(a.type==='READY'&&(a.ready===undefined||typeof a.ready==='boolean'))action={type:a.type,ready:a.ready};
  else if(a.type==='SETTINGS') {
    const {type,settings:s,...direct}=a;
    if(!settings(direct)||(s!==undefined&&!settings(s)))throw Error('Invalid settings');
    action={type:'SETTINGS',...(direct as Partial<RoomSettings>),...(s===undefined?{}:{settings:s as Partial<RoomSettings>})};
  } else throw Error('Invalid action');
  return {v:1,type:'ACTION',id:input.id,revision:input.revision,action};
}

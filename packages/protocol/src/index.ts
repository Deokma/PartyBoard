/** Versioned, shared PartyBoard wire protocol. All client input remains untrusted. */
export const VERSION = 1 as const;
export const MAX_PLAYERS = 8;
export type Language = 'ru' | 'en';
export type Role = 'host' | 'player';
export const PLAYER_COLORS=['red','blue','green','yellow','purple','orange','pink','cyan','teal'] as const;
export type PlayerColor=typeof PLAYER_COLORS[number];
export function isPlayerColor(value:unknown):value is PlayerColor{return typeof value==='string'&&(PLAYER_COLORS as readonly string[]).includes(value)}
export const DUNGEON_HEROES=['knight','ranger','mage','alchemist','bard','rogue','paladin','barbarian','cleric','dwarf','druid','pirate'] as const;
export type DungeonHero=typeof DUNGEON_HEROES[number];
export function isDungeonHero(value:unknown):value is DungeonHero{return typeof value==='string'&&(DUNGEON_HEROES as readonly string[]).includes(value)}
const heroByColor:Record<string,DungeonHero>={red:'knight',blue:'mage',green:'ranger',yellow:'paladin',purple:'bard',orange:'barbarian',pink:'alchemist',cyan:'rogue',teal:'cleric'};
/** Preserve valid prior selections; allocate deterministic unique portraits to legacy seats. */
export function resolveDungeonHeroes<T extends {color:string;dungeonHero?:DungeonHero}>(players:readonly T[]): (T&{dungeonHero:DungeonHero})[]{
 const taken=new Set<DungeonHero>();
 const reserved=players.map(p=>{if(isDungeonHero(p.dungeonHero)&&!taken.has(p.dungeonHero)){taken.add(p.dungeonHero);return p.dungeonHero}return undefined});
 return players.map((p,i)=>{const preferred=heroByColor[p.color.toLowerCase()];const hero=reserved[i]??(preferred&&!taken.has(preferred)?preferred:DUNGEON_HEROES.find(id=>!taken.has(id))!);taken.add(hero);return {...p,dungeonHero:hero}});
}

export interface Session {code:string; token:string; role:Role; id:string}
export interface Player {id:string; nickname:string; color:string; connected:boolean; ready:boolean; dungeonHero?:DungeonHero}
export interface RoomSettings {short:boolean; timerSeconds:number; assistance:boolean; simplified?:boolean; inns?:boolean; traders?:boolean}
export interface RoomState<Game=unknown> {
  code:string; gameId?:string; status:'LOBBY'|'IN_GAME'|'FINISHED'|'CLOSED'; revision:number;
  players:Player[]; settings:RoomSettings; game:Game|null; paused:boolean; deadline:number|null;
  /** Server Unix time (ms) when this STATE was created; optional for v1 compatibility. */
  serverTime?:number;
}
export type IslandResource='wood'|'clay'|'grain'|'wool'|'ore';
export type IslandResourceMap=Partial<Record<IslandResource,number>>;
export type CourtRole='whisperer'|'regent'|'scribe'|'broker'|'mason'|'wright'|'watchman'|'factor'|'patron';
export type Action =
 | {type:'START_GAME'|'PAUSE'|'RESUME'|'RESET'|'SKIP_MEEPLE'|'END_TURN'|'LEAVE'|'REQUEST_STATE'}
 | {type:'KICK';playerId:string}
 | {type:'READY';ready?:boolean}
 | {type:'DUNGEON_HERO';hero:DungeonHero}
 | {type:'TILE_COLOR';color:PlayerColor}
 | ({type:'SETTINGS';settings?:Partial<RoomSettings>} & Partial<RoomSettings>)
 | {type:'PLACE_TILE';x:number;y:number;rotation:number}
 | {type:'PLACE_MEEPLE';featureId:string;piece?:'normal'|'large'|'builder'|'pig'}
 | {type:'DUNGEON_OPEN'|'DUNGEON_PASS'|'DUNGEON_FIGHT'|'DUNGEON_RETREAT'}
 | {type:'DUNGEON_CARD';cardId:string}
 | {type:'DUNGEON_GEAR_OFFER';target:string;give:string;want:string}
 | {type:'DUNGEON_GEAR_REPLY';offerId:number;accept:boolean}
 | {type:'DUNGEON_GEAR_CANCEL';offerId:number}
 | {type:'DUNGEON_CHOICE';choice:'safe'|'risk'}
 | {type:'COURT_DRAFT';role:CourtRole}
 | {type:'COURT_MARK';role:CourtRole|null}
 | {type:'COURT_INCOME';choice:'coins'|'blueprints'}
 | {type:'COURT_BUILD'|'COURT_DISCARD';cardId:string}
  | {type:'COURT_END'}
 | {type:'ISLAND_OUTPOST'|'ISLAND_TOWN';vertex:string}
 | {type:'ISLAND_ROAD';edge:string}
 | {type:'ISLAND_STORM';tile:string}
 | {type:'ISLAND_ROLL'|'ISLAND_END'}
 | {type:'ISLAND_BANK_TRADE';give:IslandResource;want:IslandResource}
 | {type:'ISLAND_OFFER';target:string|null;give:IslandResourceMap;want:IslandResourceMap}
 | {type:'ISLAND_ACCEPT'|'ISLAND_DECLINE'|'ISLAND_CANCEL';offerId:number}
 | {type:'HORIZON_CHOOSE';cardId:string;mode:'build'|'salvage';draftId:string;era:number;round:number};
export type ClientMessage = {v:1;type:'AUTH';token:string} | {v:1;type:'ACTION';id:string;revision:number;action:Action};
export type ServerMessage<Game=unknown> = {v:1;type:'STATE';state:RoomState<Game>} | {v:1;type:'ERROR';message:string;id?:string};
const simple = new Set(['START_GAME','PAUSE','RESUME','RESET','SKIP_MEEPLE','END_TURN','LEAVE','REQUEST_STATE','DUNGEON_OPEN','DUNGEON_PASS','DUNGEON_FIGHT','DUNGEON_RETREAT','COURT_END','ISLAND_ROLL','ISLAND_END']);
const courtRoles=new Set<CourtRole>(['whisperer','regent','scribe','broker','mason','wright','watchman','factor','patron']);
function courtRole(v:unknown):v is CourtRole{return typeof v==='string'&&courtRoles.has(v as CourtRole)}
function record(v:unknown): v is Record<string,unknown> {return typeof v==='object'&&v!==null&&!Array.isArray(v)}
function str(v:unknown,max:number):v is string {return typeof v==='string'&&v.length>0&&v.length<=max}
function integer(v:unknown,min:number,max:number):v is number {return typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max}
const islandResources=new Set<IslandResource>(['wood','clay','grain','wool','ore']);
function islandResource(v:unknown):v is IslandResource{return typeof v==='string'&&islandResources.has(v as IslandResource)}
function islandMap(v:unknown):v is IslandResourceMap{return record(v)&&Object.entries(v).every(([k,n])=>islandResource(k)&&integer(n,0,9))&&Object.values(v).length>0&&(Object.values(v) as number[]).reduce((a,b)=>a+b,0)>=1&&(Object.values(v) as number[]).reduce((a,b)=>a+b,0)<=9}
function settings(v:unknown):boolean {return record(v)&&Object.entries(v).every(([k,x])=>k==='timerSeconds'?integer(x,0,600):['short','assistance','simplified','inns','traders'].includes(k)&&typeof x==='boolean')}
export function parseClientMessage(input:unknown):ClientMessage {
  if(!record(input)||input.v!==1)throw Error('Invalid protocol version');
  if(input.type==='AUTH'&&str(input.token,200))return {v:1,type:'AUTH',token:input.token};
  if(input.type!=='ACTION'||!str(input.id,96)||!integer(input.revision,0,Number.MAX_SAFE_INTEGER)||!record(input.action))throw Error('Invalid message');
  const a=input.action; let action:Action;
  if(typeof a.type==='string'&&simple.has(a.type))action={type:a.type} as Action;
  else if((a.type==='ISLAND_OUTPOST'||a.type==='ISLAND_TOWN')&&str(a.vertex,64))action={type:a.type,vertex:a.vertex};
  else if(a.type==='ISLAND_ROAD'&&str(a.edge,64))action={type:a.type,edge:a.edge};
  else if(a.type==='ISLAND_STORM'&&str(a.tile,64))action={type:a.type,tile:a.tile};
  else if(a.type==='ISLAND_BANK_TRADE'&&islandResource(a.give)&&islandResource(a.want)&&a.give!==a.want)action={type:a.type,give:a.give,want:a.want};
  else if(a.type==='ISLAND_OFFER'&&(a.target===null||str(a.target,96))&&islandMap(a.give)&&islandMap(a.want))action={type:a.type,target:a.target,give:a.give,want:a.want};
  else if((a.type==='ISLAND_ACCEPT'||a.type==='ISLAND_DECLINE'||a.type==='ISLAND_CANCEL')&&integer(a.offerId,1,1000000))action={type:a.type,offerId:a.offerId};
  else if(a.type==='HORIZON_CHOOSE'&&str(a.cardId,64)&&str(a.draftId,64)&&integer(a.era,1,3)&&integer(a.round,1,4)&&(a.mode==='build'||a.mode==='salvage'))action={type:a.type,cardId:a.cardId,mode:a.mode,draftId:a.draftId,era:a.era,round:a.round};
  else if(a.type==='COURT_DRAFT'&&courtRole(a.role))action={type:a.type,role:a.role};
  else if(a.type==='COURT_MARK'&&(a.role===null||courtRole(a.role)))action={type:a.type,role:a.role};
  else if(a.type==='COURT_INCOME'&&(a.choice==='coins'||a.choice==='blueprints'))action={type:a.type,choice:a.choice};
  else if((a.type==='COURT_BUILD'||a.type==='COURT_DISCARD')&&str(a.cardId,64))action={type:a.type,cardId:a.cardId};
  else if(a.type==='TILE_COLOR'&&isPlayerColor(a.color))action={type:a.type,color:a.color};
    else if(a.type==='DUNGEON_HERO'&&isDungeonHero(a.hero))action={type:a.type,hero:a.hero};
  else if(a.type==='DUNGEON_GEAR_OFFER'&&str(a.target,96)&&str(a.give,64)&&str(a.want,64)&&a.give!==a.want)action={type:a.type,target:a.target,give:a.give,want:a.want};
  else if(a.type==='DUNGEON_GEAR_REPLY'&&integer(a.offerId,1,Number.MAX_SAFE_INTEGER)&&typeof a.accept==='boolean')action={type:a.type,offerId:a.offerId,accept:a.accept};
  else if(a.type==='DUNGEON_GEAR_CANCEL'&&integer(a.offerId,1,Number.MAX_SAFE_INTEGER))action={type:a.type,offerId:a.offerId};
  else if(a.type==='DUNGEON_CARD'&&str(a.cardId,64))action={type:a.type,cardId:a.cardId};
  else if(a.type==='DUNGEON_CHOICE'&&(a.choice==='safe'||a.choice==='risk'))action={type:a.type,choice:a.choice};
  else if(a.type==='PLACE_TILE'&&integer(a.x,-114,114)&&integer(a.y,-114,114)&&integer(a.rotation,0,3)) action={type:a.type,x:a.x,y:a.y,rotation:a.rotation};
  else if(a.type==='PLACE_MEEPLE'&&str(a.featureId,64)&&(a.piece===undefined||a.piece==='normal'||a.piece==='large'||a.piece==='builder'||a.piece==='pig'))action={type:a.type,featureId:a.featureId,...(a.piece===undefined?{}:{piece:a.piece})};
  else if(a.type==='KICK'&&str(a.playerId,96))action={type:a.type,playerId:a.playerId};
  else if(a.type==='READY'&&(a.ready===undefined||typeof a.ready==='boolean'))action={type:a.type,ready:a.ready};
  else if(a.type==='SETTINGS') {
    const {type,settings:s,...direct}=a;
    if(!settings(direct)||(s!==undefined&&!settings(s)))throw Error('Invalid settings');
    action={type:'SETTINGS',...(direct as Partial<RoomSettings>),...(s===undefined?{}:{settings:s as Partial<RoomSettings>})};
  } else throw Error('Invalid action');
  return {v:1,type:'ACTION',id:input.id,revision:input.revision,action};
}

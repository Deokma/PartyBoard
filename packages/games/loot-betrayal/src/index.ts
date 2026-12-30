import { MAX_PLAYERS } from '../../../protocol/src/index';
export type CardKind = "gear"|"boost"|"hex"|"aid";
export type Card = {id:string; kind:CardKind; name:string; en:string; power:number; slot?: "weapon"|"armor"; icon:string};
const templates:Omit<Card,"id">[]=[
 {kind:"gear",name:"Сковорода возмездия",en:"Frying pan of vengeance",power:2,slot:"weapon",icon:"⚔"},
 {kind:"gear",name:"Копьё из швабры",en:"Mop spear",power:3,slot:"weapon",icon:"⚔"},
 {kind:"gear",name:"Шлем из кастрюли",en:"Cooking pot helmet",power:2,slot:"armor",icon:"⛨"},
 {kind:"gear",name:"Доспех из чеков",en:"Receipt armor",power:3,slot:"armor",icon:"⛨"},
 {kind:"boost",name:"Подозрительный эликсир",en:"Suspicious elixir",power:3,icon:"✦"},
 {kind:"boost",name:"Героический сыр",en:"Heroic cheese",power:5,icon:"✦"},
 {kind:"hex",name:"Налог на доблесть",en:"Heroism tax",power:3,icon:"☠"},
 {kind:"hex",name:"Внезапная проверка",en:"Surprise inspection",power:5,icon:"☠"},
 {kind:"aid",name:"Сомнительная помощь",en:"Dubious assistance",power:4,icon:"✚"},
 {kind:"aid",name:"Боевой бутерброд",en:"Battle sandwich",power:2,icon:"✚"}
];
export type Monster={name:string;en:string;power:number;icon:string;reward:number};
const monsters:Monster[]=[
 {name:"Крыса-арендодатель",en:"Landlord rat",power:2,icon:"rat",reward:1},
 {name:"Скелет-бухгалтер",en:"Skeleton accountant",power:4,icon:"skull",reward:2},
 {name:"Гоблин с жалобой",en:"Complaining goblin",power:5,icon:"goblin",reward:2},
 {name:"Огр на диете",en:"Ogre on a diet",power:7,icon:"ogre",reward:2},
 {name:"Дракон-должник",en:"Dragon in debt",power:10,icon:"dragon",reward:3},
 {name:"Демон дедлайнов",en:"Deadline demon",power:12,icon:"demon",reward:3},
];
type Door={kind:"monster";monster:Monster}|{kind:"loot"}|{kind:"trap"};
type Player={id:string;level:number;hand:Card[];gear:Card[]};
type Event={key:string;actor?:string;name?:string;en?:string;value?:number};
export type Phase="prepare"|"response"|"resolve"|"finished";
export interface State {players:Player[];active:number;phase:Phase;target:number;deck:Card[];discard:Card[];doors:Door[];combat:null|{monster:Monster;boost:number;hex:number;helpers:string[];responders:string[]};events:Event[];winner:string|null;round:number}
export type DungeonAction={type:"DUNGEON_OPEN"|"DUNGEON_PASS"|"DUNGEON_FIGHT"|"DUNGEON_RETREAT"}|{type:"DUNGEON_CARD";cardId:string};
const fail=(s:string):never=>{throw Error(s)};
function shuffle<T>(a:T[],random:()=>number){for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function makeDoors(random:()=>number){return shuffle<Door>([...monsters.flatMap(monster=>Array.from({length:3},()=>({kind:"monster" as const,monster}))),...Array.from({length:4},()=>({kind:"loot" as const})),...Array.from({length:3},()=>({kind:"trap" as const}))],random)}
function event(s:State,e:Event){s.events.push(e);s.events=s.events.slice(-8)}
function draw(s:State,p:Player,n:number){for(let i=0;i<n;i++){if(!s.deck.length){s.deck=shuffle(s.discard.splice(0),Math.random)}const c=s.deck.pop();if(!c)break;if(p.hand.length>=7)s.discard.push(p.hand.shift()!);p.hand.push(c);}}
export function createGame(ids:string[],short=false,random=Math.random):State{
 if(ids.length<2||ids.length>MAX_PLAYERS||new Set(ids).size!==ids.length)fail("Invalid players");
 const s:State={players:ids.map(id=>({id,level:1,hand:[],gear:[]})),active:0,phase:"prepare",target:short?4:8,deck:shuffle(templates.flatMap((c,i)=>Array.from({length:ids.length>5?8:5},(_,j)=>({...c,id:i+"-"+j}))),random),discard:[],doors:makeDoors(random),combat:null,events:[],winner:null,round:1};for(const p of s.players)draw(s,p,3);return s;
}
export function actor(s:State):string{return s.phase==="response"?s.combat!.responders[0]:s.players[s.active].id}
function strength(p:Player){return p.level+p.gear.reduce((n,c)=>n+c.power,0)}
function next(s:State){s.active=(s.active+1)%s.players.length;if(s.active===0)s.round++;s.combat=null;s.phase="prepare";draw(s,s.players[s.active],1)}
function responseDone(s:State){s.combat!.responders.shift();if(!s.combat!.responders.length)s.phase="resolve"}
export function applyGameAction(original:State,who:string,a:DungeonAction):State{
 if(original.phase==="finished"||actor(original)!==who)fail("Not your turn");
 const s=JSON.parse(JSON.stringify(original)) as State;
 const p=s.players.find(q=>q.id===who)!;const active=s.players[s.active];const c=s.combat;
 if(a.type==="DUNGEON_CARD"){
  const i=p.hand.findIndex(card=>card.id===a.cardId);if(i<0)fail("Card not in hand");const card=p.hand[i];
  if(s.phase==="prepare"&&card.kind==="gear"){const old=p.gear.findIndex(x=>x.slot===card.slot);if(old>=0)s.discard.push(...p.gear.splice(old,1));p.gear.push(card);p.hand.splice(i,1);}
  else if(s.phase==="response"&&c&&(card.kind==="hex"||card.kind==="aid")){if(card.kind==="hex")c.hex+=card.power;else{c.boost+=card.power;c.helpers.push(who);}s.discard.push(...p.hand.splice(i,1));responseDone(s)}
  else if(s.phase==="resolve"&&c&&card.kind==="boost"){c.boost+=card.power;s.discard.push(...p.hand.splice(i,1));}
  else return fail("Card cannot be played now");
  event(s,{key:card.kind,actor:who,name:card.name,en:card.en,value:card.power});return s;
 }
 if(s.phase==="prepare"&&a.type==="DUNGEON_OPEN"){
  if(!s.doors.length)s.doors=makeDoors(Math.random);
  const door=s.doors.pop()!;
  if(door.kind==="loot"){draw(s,p,2);event(s,{key:"loot",actor:who});next(s)}
  else if(door.kind==="trap"){p.level=Math.max(1,p.level-1);event(s,{key:"trap",actor:who});next(s)}
  else{s.combat={monster:door.monster,boost:0,hex:0,helpers:[],responders:s.players.map(x=>x.id).filter(id=>id!==who)};s.phase="response";event(s,{key:"monster",actor:who,name:door.monster.name,en:door.monster.en})}
  return s;
 }
 if(s.phase==="response"&&a.type==="DUNGEON_PASS"){event(s,{key:"pass",actor:who});responseDone(s);return s}
 if(s.phase==="resolve"&&c&&(a.type==="DUNGEON_FIGHT"||a.type==="DUNGEON_RETREAT")){
  if(a.type==="DUNGEON_FIGHT"&&strength(active)+c.boost>c.monster.power+c.hex){active.level++;draw(s,active,c.monster.reward);for(const id of c.helpers)draw(s,s.players.find(x=>x.id===id)!,1);event(s,{key:"win",actor:who,name:c.monster.name,en:c.monster.en,value:active.level});if(active.level>=s.target){s.winner=who;s.phase="finished";s.combat=null;return s}}
  else if(a.type==="DUNGEON_RETREAT"){draw(s,p,1);event(s,{key:"retreat",actor:who})}
  else{p.level=Math.max(1,p.level-1);event(s,{key:"lose",actor:who})}
  next(s);return s;
 }
 return fail("Illegal dungeon action");
}
export function autoTurn(s:State):State{
 if(s.phase==="finished")return s;
 const type=s.phase==="prepare"?"DUNGEON_OPEN":s.phase==="response"?"DUNGEON_PASS":"DUNGEON_FIGHT";
 return applyGameAction(s,actor(s),{type});
}
export function publicGame(s:State,viewer?:string){
 return {phase:s.phase,currentPlayer:actor(s),activePlayer:s.players[s.active].id,target:s.target,round:s.round,players:s.players.map(p=>({id:p.id,level:p.level,power:strength(p),gear:p.gear,handCount:p.hand.length})),hand:s.players.find(p=>p.id===viewer)?.hand??[],combat:s.combat?{monster:s.combat.monster,heroPower:strength(s.players[s.active])+s.combat.boost,monsterPower:s.combat.monster.power+s.combat.hex,remaining:s.combat.responders.length}:null,events:s.events,winner:s.winner};
}
export type PublicDungeon=ReturnType<typeof publicGame>;

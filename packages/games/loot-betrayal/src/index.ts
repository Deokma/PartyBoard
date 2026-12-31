import { MAX_PLAYERS } from '../../../protocol/src/index';
import { handTemplates,doorTemplates,deckCatalog,type Card,type Monster,type Door,type EncounterId,type TrapEffect,type CardArt } from './cards';
export { deckCatalog,gearSlots } from './cards';
export type { Card,CardKind,Monster,GearSlot,TrapEffect,EncounterId,Door } from './cards';
export type EncounterChoice="safe"|"risk";
const encounters:Record<EncounterId,{name:string;en:string}>={
 forge:{name:"Кузница на колёсах",en:"Wandering forge"},
 chest:{name:"Сундук с печатью",en:"Sealed chest"},
 trader:{name:"Призрак-меняла",en:"Ghost trader"},
 sanctuary:{name:"Тайный приют",en:"Secret refuge"}
};
type Player={id:string;level:number;hand:Card[];gear:Card[]};
type Event={key:string;actor?:string;name?:string;en?:string;value?:number;encounter?:EncounterId;effect?:TrapEffect;art?:CardArt};
export type Phase="prepare"|"response"|"resolve"|"encounter"|"finished";
export interface State {players:Player[];active:number;phase:Phase;target:number;deck:Card[];discard:Card[];doors:Door[];encounter?:EncounterId|null;combat:null|{monster:Monster;boost:number;hex:number;helpers:string[];responders:string[]};events:Event[];winner:string|null;round:number}
export type DungeonAction={type:"DUNGEON_OPEN"|"DUNGEON_PASS"|"DUNGEON_FIGHT"|"DUNGEON_RETREAT"}|{type:"DUNGEON_CARD";cardId:string}|{type:"DUNGEON_CHOICE";choice:EncounterChoice};
const fail=(s:string):never=>{throw Error(s)};
function shuffle<T>(a:T[],random:()=>number){for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function makeDoors(random:()=>number){return shuffle<Door>(doorTemplates.map(door=>({...door})),random)}
function event(s:State,e:Event){s.events.push(e);s.events=s.events.slice(-8)}
function draw(s:State,p:Player,n:number){let count=0;for(let i=0;i<n;i++){if(!s.deck.length){s.deck=shuffle(s.discard.splice(0),Math.random)}const c=s.deck.pop();if(!c)break;if(p.hand.length>=7)s.discard.push(p.hand.shift()!);p.hand.push(c);count++;}return count;}
export function createGame(ids:string[],short=false,random=Math.random):State{
 if(ids.length<2||ids.length>MAX_PLAYERS||new Set(ids).size!==ids.length)fail("Invalid players");
 const s:State={players:ids.map(id=>({id,level:1,hand:[],gear:[]})),active:0,phase:"prepare",target:short?4:8,deck:shuffle(handTemplates.map((c,i)=>({...c,id:"card-"+i})),random),discard:[],doors:makeDoors(random),encounter:null,combat:null,events:[],winner:null,round:1};for(const p of s.players)draw(s,p,3);return s;
}
export function actor(s:State):string{return s.phase==="response"?s.combat!.responders[0]:s.players[s.active].id}
function strength(p:Player){return p.level+p.gear.reduce((n,c)=>n+c.power,0)}
function next(s:State){s.active=(s.active+1)%s.players.length;if(s.active===0)s.round++;s.combat=null;s.encounter=null;s.phase="prepare";draw(s,s.players[s.active],1)}
// The offered equipment is always the weakest equipped piece (stable tie order).
function forgeItem(p:Player){return p.gear.filter(card=>card.slot!=="role").reduce<Card|undefined>((best,card)=>!best||card.power<best.power?card:best,undefined)}
function canChooseRisk(p:Player,id:EncounterId){
 return id==="forge"?!!forgeItem(p):id==="chest"?p.level>1:id==="trader"?p.hand.length>0:true;
}
function resolveEncounter(s:State,p:Player,id:EncounterId,choice:EncounterChoice){
 if(choice!=="safe"&&choice!=="risk")fail("Invalid encounter choice");
 if(choice==="risk"&&!canChooseRisk(p,id))fail("Encounter cost unavailable");
 let count=0;
 if(id==="forge"){
  if(choice==="risk"){const item=forgeItem(p)!;s.discard.push(...p.gear.splice(p.gear.indexOf(item),1));count=draw(s,p,3)}
  else count=draw(s,p,1);
 }else if(id==="chest"){
  if(choice==="risk"){p.level--;count=draw(s,p,3)}else count=draw(s,p,1);
 }else if(id==="trader"){
  if(choice==="risk"){s.discard.push(p.hand.shift()!);count=draw(s,p,2)}
  // Keeping the existing hand is always free. No private card identity enters the log.
 }else if(id==="sanctuary"){
  if(choice==="risk"){for(const other of s.players)count+=draw(s,other,1);}
  else count=draw(s,p,2);
 }
 event(s,{key:"encounter_"+id+"_"+choice,actor:p.id,...encounters[id],encounter:id,value:count});
}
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
  if(card.effect==="draw"&&(card.kind==="boost"||card.kind==="aid"))draw(s,p,1);
  if(card.effect==="discard"&&card.kind==="hex"&&active.hand.length)s.discard.push(active.hand.shift()!);
  event(s,{key:card.kind,actor:who,name:card.name,en:card.en,value:card.power,art:card.art});return s;
 }
 if(s.phase==="prepare"&&a.type==="DUNGEON_OPEN"){
  if(!s.doors.length)s.doors=makeDoors(Math.random);
  const door=s.doors.pop()!;
  if(door.kind==="loot"){
   const count=draw(s,p,(door.count??2)+(p.gear.some(c=>c.trait==="merchant")?1:0));
   event(s,{key:"loot",actor:who,name:door.name,en:door.en,value:count});next(s)
  }
  else if(door.kind==="trap"){
   const effect=door.effect??"level",count=door.count??1;
   let lost=0;
   if(effect==="hand"&&!p.gear.some(c=>c.trait==="packer")){
    const cards=p.hand.splice(0,count);s.discard.push(...cards);lost=cards.length;
   }else if(effect==="gear"&&!p.gear.some(c=>c.trait==="guardian")){
    const item=forgeItem(p);if(item){s.discard.push(...p.gear.splice(p.gear.indexOf(item),1));lost=1;}
   }else if(effect==="level"&&!p.gear.some(c=>c.trait==="scout")){
    const before=p.level;p.level=Math.max(1,p.level-count);lost=before-p.level;
   }
   event(s,{key:"trap",actor:who,name:door.name,en:door.en,effect,value:lost});next(s)
  }
  else if(door.kind==="encounter"){s.encounter=door.id;s.phase="encounter";event(s,{key:"encounter",actor:who,...encounters[door.id],encounter:door.id})}
  else{s.combat={monster:door.monster,boost:0,hex:0,helpers:[],responders:s.players.map(x=>x.id).filter(id=>id!==who)};s.phase="response";event(s,{key:"monster",actor:who,name:door.monster.name,en:door.monster.en})}
  return s;
 }
 if(s.phase==="encounter"&&s.encounter&&a.type==="DUNGEON_CHOICE"){resolveEncounter(s,p,s.encounter,a.choice);next(s);return s}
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
 if(s.phase==="encounter")return applyGameAction(s,actor(s),{type:"DUNGEON_CHOICE",choice:"safe"});
 const who=actor(s),p=s.players[s.active];
 // Improve gear only, never replace it with a lower/equal-power item.
 if(s.phase==="prepare"){
  const item=p.hand.filter(c=>c.kind==="gear"&&c.power>(p.gear.find(g=>g.slot===c.slot)?.power??0)).sort((a,b)=>b.power-a.power)[0];
  return applyGameAction(s,who,item?{type:"DUNGEON_CARD",cardId:item.id}:{type:"DUNGEON_OPEN"});
 }
 if(s.phase==="response")return applyGameAction(s,who,{type:"DUNGEON_PASS"});
 const c=s.combat!;
 if(strength(p)+c.boost>c.monster.power+c.hex)return applyGameAction(s,who,{type:"DUNGEON_FIGHT"});
 const boosts=p.hand.filter(card=>card.kind==="boost").sort((a,b)=>b.power-a.power);
 const enough=strength(p)+c.boost+boosts.reduce((sum,card)=>sum+card.power,0)>c.monster.power+c.hex;
 return applyGameAction(s,who,enough&&boosts.length?{type:"DUNGEON_CARD",cardId:boosts[0].id}:{type:"DUNGEON_RETREAT"});
}
export function publicGame(s:State,viewer?:string){
 const p=s.players[s.active],id=s.encounter;
 const encounter=s.phase==="encounter"&&id?{id,...encounters[id],canRisk:canChooseRisk(p,id),forgeItem:id==="forge"?forgeItem(p):undefined}:null;
 return {catalog:deckCatalog,deckCount:s.deck.length,doorsCount:s.doors.length,encounter,phase:s.phase,currentPlayer:actor(s),activePlayer:s.players[s.active].id,target:s.target,round:s.round,players:s.players.map(p=>({id:p.id,level:p.level,power:strength(p),gear:p.gear,handCount:p.hand.length})),hand:s.players.find(p=>p.id===viewer)?.hand??[],combat:s.combat?{monster:s.combat.monster,heroPower:strength(s.players[s.active])+s.combat.boost,monsterPower:s.combat.monster.power+s.combat.hex,remaining:s.combat.responders.length}:null,events:s.events,winner:s.winner};
}
export type PublicDungeon=ReturnType<typeof publicGame>;

import {gearPower,monsterBonus,cardImpact,protects,hasTreasureSense,type Ability} from './abilities';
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
type GearOffer={id:number;from:string;to:string;give:string;want:string};
type Event={key:string;actor?:string;name?:string;en?:string;value?:number;encounter?:EncounterId;effect?:TrapEffect;art?:CardArt;ability?:Ability;impact?:{hero:number;monster:number};outcome?:{draw?:number;discard?:number;lostGear?:number;lostLevel?:number;guarded?:boolean;reward?:number;helperDraw?:number;rewardChange?:number;retreatChange?:number;guardActive?:boolean}};
export type Phase="prepare"|"response"|"resolve"|"encounter"|"finished";
export interface State {players:Player[];active:number;phase:Phase;target:number;deck:Card[];discard:Card[];doors:Door[];encounter?:EncounterId|null;combat:null|{monster:Monster;boost:number;hex:number;helpers:string[];responders:string[];guarded?:boolean;lootDelta?:number;retreatDelta?:number;doubleHelpers?:string[];usedBoostIds?:string[]};events:Event[];winner:string|null;round:number;gearOffer?:GearOffer|null;gearOfferSeq?:number}
export type DungeonAction={type:"DUNGEON_OPEN"|"DUNGEON_PASS"|"DUNGEON_FIGHT"|"DUNGEON_RETREAT"}|{type:"DUNGEON_CARD";cardId:string}|{type:"DUNGEON_CHOICE";choice:EncounterChoice}|{type:"DUNGEON_GEAR_OFFER";target:string;give:string;want:string}|{type:"DUNGEON_GEAR_REPLY";offerId:number;accept:boolean}|{type:"DUNGEON_GEAR_CANCEL";offerId:number};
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
function strength(p:Player){return gearPower(p)}
export function swapGearDelta(p:{level:number;gear:Card[]},give:Card,want:Card){return gearPower({level:p.level,gear:p.gear.map(c=>c.id===give.id?want:c)})-gearPower(p)}
function validGearOffer(s:State,offer=s.gearOffer){
 if(s.phase!=="prepare"||!offer||s.players[s.active].id!==offer.from||offer.from===offer.to)return null;
 const from=s.players.find(p=>p.id===offer.from),to=s.players.find(p=>p.id===offer.to);
 const give=from?.gear.find(c=>c.id===offer.give),want=to?.gear.find(c=>c.id===offer.want);
 if(!from||!to||!give||!want||give.kind!=="gear"||want.kind!=="gear"||!give.slot||give.slot==="role"||give.slot!==want.slot||give.id===want.id)return null;
 return {id:offer.id,from:from.id,to:to.id,give,want,fromDelta:swapGearDelta(from,give,want),toDelta:swapGearDelta(to,want,give)};
}
function tradeLog(s:State,key:string,actor:string,offer:NonNullable<ReturnType<typeof validGearOffer>>){event(s,{key,actor,name:offer.give.name+" ↔ "+offer.want.name,en:offer.give.en+" ↔ "+offer.want.en});}
function expireTrade(s:State){const offer=validGearOffer(s);if(offer)tradeLog(s,"trade_expired",offer.from,offer);s.gearOffer=null;}
function battle(s:State){const c=s.combat!,p=s.players[s.active];return {heroPower:Math.max(1,gearPower(p,c.monster)+c.boost),monsterPower:Math.max(1,c.monster.power+monsterBonus(p,c.monster)+c.hex),gearBonus:gearPower(p,c.monster)-strength(p),monsterBonus:monsterBonus(p,c.monster),rawReward:c.monster.reward+(c.monster.ability==="rich"?1:0)+(c.lootDelta??0),reward:Math.max(1,c.monster.reward+(c.monster.ability==="rich"?1:0)+(c.lootDelta??0)),retreatDraw:(c.monster.ability==="relentless"?0:1)+(c.retreatDelta??0),lossLevel:c.guarded?0:Math.min(1,p.level-1),lossHand:c.monster.ability==="costly"?Math.min(1,p.hand.length):0,lossGear:c.monster.ability==="shatter"&&!!forgeItem(p)?1:0,guarded:!!c.guarded,usedBoostIds:c.usedBoostIds??[]}}
function next(s:State){s.gearOffer=null;s.active=(s.active+1)%s.players.length;if(s.active===0)s.round++;s.combat=null;s.encounter=null;s.phase="prepare";draw(s,s.players[s.active],1)}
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
 const replying=a.type==="DUNGEON_GEAR_REPLY";
 if(original.phase==="finished"||(!replying&&actor(original)!==who))fail("Not your turn");
 const s=JSON.parse(JSON.stringify(original)) as State;
 if(a.type==="DUNGEON_GEAR_OFFER"||a.type==="DUNGEON_GEAR_REPLY"||a.type==="DUNGEON_GEAR_CANCEL"){
  if(s.phase!=="prepare")return fail("Gear trade requires preparation");
  const current=validGearOffer(s);
  if(a.type==="DUNGEON_GEAR_OFFER"){
   if(current)return fail("Gear trade already pending");
   const id=(s.gearOfferSeq??0)+1,offer={id,from:who,to:a.target,give:a.give,want:a.want};
   const proposed=validGearOffer(s,offer);if(!proposed)return fail("Invalid gear exchange");
   s.gearOffer=offer;s.gearOfferSeq=id;tradeLog(s,"trade_offer",who,proposed);return s;
  }
  if(!current||current.id!==a.offerId)return fail("Gear offer expired");
  if(a.type==="DUNGEON_GEAR_CANCEL"){if(current.from!==who)return fail("Only proposer can cancel");tradeLog(s,"trade_cancel",who,current);s.gearOffer=null;return s;}
  if(current.to!==who||typeof a.accept!=="boolean")return fail("Only recipient can reply");
  if(a.accept){const from=s.players.find(p=>p.id===current.from)!,to=s.players.find(p=>p.id===current.to)!;
   from.gear[from.gear.findIndex(c=>c.id===current.give.id)]=current.want;to.gear[to.gear.findIndex(c=>c.id===current.want.id)]=current.give;
   tradeLog(s,"trade_complete",who,current);
  }else tradeLog(s,"trade_decline",who,current);
  s.gearOffer=null;return s;
 }
 const p=s.players.find(q=>q.id===who)!;const active=s.players[s.active];const c=s.combat;
 if(a.type==="DUNGEON_CARD"){
  const i=p.hand.findIndex(card=>card.id===a.cardId);if(i<0)fail("Card not in hand");const card=p.hand[i];
  const beforePower=strength(p);let impact:{hero:number;monster:number}|undefined;let outcome:Event["outcome"]|undefined;
  if(s.phase==="prepare"&&card.kind==="gear"){const old=p.gear.findIndex(x=>x.slot===card.slot);if(old>=0&&s.gearOffer?.give===p.gear[old].id)expireTrade(s);if(old>=0)s.discard.push(...p.gear.splice(old,1));p.gear.push(card);p.hand.splice(i,1);}
  else if(c&&((s.phase==="response"&&(card.kind==="hex"||card.kind==="aid"))||(s.phase==="resolve"&&card.kind==="boost"))){
   if(card.kind==="boost"&&c.usedBoostIds?.includes(card.id))return fail("Boost already used in this fight");
   const before=battle(s);impact=cardImpact(before,card);c.boost+=impact.hero;c.hex+=impact.monster;
   if(card.kind==="aid"){c.helpers.push(who);if(card.effect==="doubleAid")(c.doubleHelpers??=[]).push(who);}
   if(card.kind==="boost")(c.usedBoostIds??=[]).push(card.id);
   if(card.effect==="guard"&&(card.kind==="aid"||card.kind==="boost"))c.guarded=true;
   if(card.effect==="plunder"&&(card.kind==="aid"||card.kind==="boost"))c.lootDelta=(c.lootDelta??0)+1;
   if(card.effect==="tax"&&card.kind==="hex")c.lootDelta=(c.lootDelta??0)-1;
   if(card.effect==="salvage"&&(card.kind==="aid"||card.kind==="boost"))c.retreatDelta=(c.retreatDelta??0)+1;
   const after=battle(s);if(card.effect==="tax"||card.effect==="plunder")outcome={rewardChange:after.reward-before.reward};if(card.effect==="salvage")outcome={retreatChange:after.retreatDraw-before.retreatDraw};if(card.effect==="guard")outcome={guardActive:after.guarded};
   s.discard.push(...p.hand.splice(i,1));if(s.phase==="response")responseDone(s);
  }
  else return fail("Card cannot be played now");
  if(card.effect==="draw"&&(card.kind==="boost"||card.kind==="aid"))outcome={draw:draw(s,p,1)};
  if(card.effect==="discard"&&card.kind==="hex"){outcome={discard:active.hand.length?1:0};if(active.hand.length)s.discard.push(active.hand.shift()!);}
  event(s,{key:card.kind,actor:who,name:card.name,en:card.en,value:card.kind==="gear"?strength(p)-beforePower:card.kind==="hex"?impact?.monster:impact?.hero,art:card.art,ability:card.ability??card.effect,impact,outcome});return s;
 }
 if(s.phase==="prepare"&&a.type==="DUNGEON_OPEN"){
  expireTrade(s);
  if(!s.doors.length)s.doors=makeDoors(Math.random);
  const door=s.doors.pop()!;
  if(door.kind==="loot"){
   const count=draw(s,p,(door.count??2)+(hasTreasureSense(p)?1:0));
   event(s,{key:"loot",actor:who,name:door.name,en:door.en,value:count});next(s)
  }
  else if(door.kind==="trap"){
   let effect=door.effect??"level",count=door.count??1;
   if(door.ability==="loadedPocket"&&p.hand.length<4)count=1;
   if(door.ability==="audit"&&p.hand.length<4)count=0;
   if(door.ability==="looseDebris"&&!forgeItem(p)&&!protects(p,"gear")){effect="hand";count=1}
   if(door.ability==="lowFloor"&&p.level===1&&!protects(p,"level")){effect="hand";count=1}
   let lost=0;
   if(effect==="hand"&&!protects(p,"hand")){
    const cards=p.hand.splice(0,count);s.discard.push(...cards);lost=cards.length;
   }else if(effect==="gear"&&!protects(p,"gear")){
    const item=door.ability==="corrode"?p.gear.filter(c=>c.slot!=="role").reduce<Card|undefined>((best,card)=>!best||card.power>best.power?card:best,undefined):forgeItem(p);if(item){s.discard.push(...p.gear.splice(p.gear.indexOf(item),1));lost=1;}
   }else if(effect==="level"&&!protects(p,"level")){
    const before=p.level;p.level=Math.max(1,p.level-count);lost=before-p.level;
   }
   event(s,{key:"trap",actor:who,name:door.name,en:door.en,effect,value:lost,ability:door.ability});next(s)
  }
  else if(door.kind==="encounter"){s.encounter=door.id;s.phase="encounter";event(s,{key:"encounter",actor:who,...encounters[door.id],encounter:door.id})}
  else{s.combat={monster:door.monster,boost:0,hex:0,helpers:[],responders:s.players.map(x=>x.id).filter(id=>id!==who)};s.phase="response";event(s,{key:"monster",actor:who,name:door.monster.name,en:door.monster.en,ability:door.monster.ability})}
  return s;
 }
 if(s.phase==="encounter"&&s.encounter&&a.type==="DUNGEON_CHOICE"){resolveEncounter(s,p,s.encounter,a.choice);next(s);return s}
 if(s.phase==="response"&&a.type==="DUNGEON_PASS"){event(s,{key:"pass",actor:who});responseDone(s);return s}
 if(s.phase==="resolve"&&c&&(a.type==="DUNGEON_FIGHT"||a.type==="DUNGEON_RETREAT")){
  const numbers=battle(s),name=c.monster.name,en=c.monster.en,ability=c.monster.ability;
  if(a.type==="DUNGEON_FIGHT"&&numbers.heroPower>numbers.monsterPower){active.level++;const reward=draw(s,active,numbers.reward);let helperDraw=0;for(const id of c.helpers)helperDraw+=draw(s,s.players.find(x=>x.id===id)!,c.doubleHelpers?.includes(id)?2:1);event(s,{key:"win",actor:who,name,en,value:active.level,ability,outcome:{reward,helperDraw}});if(active.level>=s.target){s.winner=who;s.phase="finished";s.combat=null;return s}}
  else if(a.type==="DUNGEON_RETREAT"){const count=draw(s,p,numbers.retreatDraw);event(s,{key:"retreat",actor:who,name,en,ability,value:count,outcome:{draw:count}})}
  else{p.level-=numbers.lossLevel;if(numbers.lossHand)s.discard.push(p.hand.shift()!);if(numbers.lossGear){const item=forgeItem(p)!;s.discard.push(...p.gear.splice(p.gear.indexOf(item),1));}event(s,{key:"lose",actor:who,name,en,ability,outcome:{lostLevel:numbers.lossLevel,discard:numbers.lossHand,lostGear:numbers.lossGear,guarded:numbers.guarded}})}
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
  const improved=(card:Card)=>gearPower({level:p.level,gear:[...p.gear.filter(g=>g.slot!==card.slot),card]})-strength(p);
  const item=p.hand.filter(c=>c.kind==="gear"&&improved(c)>0).sort((a,b)=>improved(b)-improved(a))[0];
  return applyGameAction(s,who,item?{type:"DUNGEON_CARD",cardId:item.id}:{type:"DUNGEON_OPEN"});
 }
 if(s.phase==="response")return applyGameAction(s,who,{type:"DUNGEON_PASS"});
 const c=s.combat!;
 const numbers=battle(s);if(numbers.heroPower>numbers.monsterPower)return applyGameAction(s,who,{type:"DUNGEON_FIGHT"});
 const boosts=p.hand.filter(card=>card.kind==="boost"&&!c.usedBoostIds?.includes(card.id)).sort((a,b)=>{const x=cardImpact(numbers,a),y=cardImpact(numbers,b);return (y.hero-y.monster)-(x.hero-x.monster)});
 const simulated={heroPower:numbers.heroPower,monsterPower:numbers.monsterPower};for(const card of boosts){const impact=cardImpact(simulated,card);simulated.heroPower+=impact.hero;simulated.monsterPower+=impact.monster;}
 const enough=simulated.heroPower>simulated.monsterPower;
 return applyGameAction(s,who,enough&&boosts.length?{type:"DUNGEON_CARD",cardId:boosts[0].id}:{type:"DUNGEON_RETREAT"});
}
export function publicGame(s:State,viewer?:string){
 const p=s.players[s.active],id=s.encounter;
 const encounter=s.phase==="encounter"&&id?{id,...encounters[id],canRisk:canChooseRisk(p,id),forgeItem:id==="forge"?forgeItem(p):undefined}:null;
 return {gearOffer:validGearOffer(s),catalog:deckCatalog,deckCount:s.deck.length,doorsCount:s.doors.length,encounter,phase:s.phase,currentPlayer:actor(s),activePlayer:s.players[s.active].id,target:s.target,round:s.round,players:s.players.map(p=>({id:p.id,level:p.level,power:strength(p),gear:p.gear,handCount:p.hand.length})),hand:s.players.find(p=>p.id===viewer)?.hand??[],combat:s.combat?{monster:s.combat.monster,...battle(s),remaining:s.combat.responders.length}:null,events:s.events,winner:s.winner};
}
export type PublicDungeon=ReturnType<typeof publicGame>;

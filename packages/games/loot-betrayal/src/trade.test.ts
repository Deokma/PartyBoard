import {describe,it,expect} from 'vitest';
import {createGame,applyGameAction,publicGame,autoTurn,type State,type Card} from './index';
const equip=(s:State,seat:number,filter:(c:Card)=>boolean)=>{
 const piles=[s.deck,s.discard,...s.players.map(p=>p.hand)];for(const pile of piles){const i=pile.findIndex(filter);if(i>=0){const c=pile.splice(i,1)[0];s.players[seat].gear.push(c);return c}}throw Error('Missing gear')
};
const pool=(s:State)=>[...s.deck,...s.discard,...s.players.flatMap(p=>[...p.gear,...p.hand])].map(c=>c.id).sort();
function setup(count=3){const s=createGame(Array.from({length:count},(_,i)=>'p'+i),true,()=>.4);
 const give=equip(s,0,c=>c.en==='Key to every problem'),want=equip(s,1,c=>c.en==='Moon chef’s saber');
 const role=equip(s,0,c=>c.slot==='role'),otherRole=equip(s,1,c=>c.slot==='role');const armor=equip(s,1,c=>c.slot==='armor');
 return {s,give,want,role,otherRole,armor,offer:{type:'DUNGEON_GEAR_OFFER' as const,target:'p1',give:give.id,want:want.id}};
}
describe('voluntary public equipped-item trade',()=>{
 it('exchanges matching equipped slots only after recipient approves, keeps turn and all physical cards in 2–8 seats',()=>{
  for(const count of [2,3,4,5,6,7,8]){
   let {s,give,want,offer}=setup(count);const initial=pool(s);const p=publicGame(s);const before=p.players.map(p=>p.power);
   const privateIds=s.players.flatMap(p=>p.hand.map(c=>c.id));
   s=applyGameAction(s,'p0',offer);
   const view=publicGame(s);const pending=view.gearOffer!;
   expect(pending).toMatchObject({from:'p0',to:'p1',give:{id:give.id},want:{id:want.id}});
   expect(view.hand).toEqual([]);for(const id of privateIds)expect(JSON.stringify(view)).not.toContain('"'+id+'"');
   expect(s.players[0].gear).toContainEqual(give);
   const old=JSON.parse(JSON.stringify(s)) as State;
   s=applyGameAction(old,'p1',{type:'DUNGEON_GEAR_REPLY',offerId:pending.id,accept:true});
   const after=publicGame(s);expect(after.gearOffer).toBeNull();expect(after.currentPlayer).toBe('p0');expect(after.phase).toBe('prepare');
   expect(s.players[0].gear).toContainEqual(want);expect(s.players[1].gear).toContainEqual(give);
   expect(after.players[0].power-before[0]).toBe(pending.fromDelta);expect(after.players[1].power-before[1]).toBe(pending.toDelta);
   expect(s.events.at(-1)?.key).toBe('trade_complete');expect(pool(s)).toEqual(initial);
   expect(()=>applyGameAction(s,'p1',{type:'DUNGEON_GEAR_REPLY',offerId:pending.id,accept:true})).toThrow('expired');
  }
 });
 it('rejects actor, foreign/unowned/hand items, role, mismatched slots and forged reply',()=>{
  let {s,offer,role,otherRole,armor}=setup();const initial=pool(s);const hand=s.players[0].hand[0];const latter=s.players[1].hand[0];
  for(const a of [{...offer,target:'p0'},{...offer,target:'unknown'},{...offer,give:hand.id},{...offer,want:latter.id},{...offer,give:offer.want,want:offer.give},{...offer,want:armor.id},{...offer,give:role.id,want:otherRole.id}])expect(()=>applyGameAction(s,'p0',a)).toThrow();
  expect(()=>applyGameAction(s,'p1',offer)).toThrow('Not your turn');
  s=applyGameAction(s,'p0',offer);const id=publicGame(s).gearOffer!.id;
  expect(()=>applyGameAction(s,'p0',offer)).toThrow('pending');
  expect(()=>applyGameAction(s,'p2',{type:'DUNGEON_GEAR_REPLY',offerId:id,accept:true})).toThrow('Only recipient');
  expect(()=>applyGameAction(s,'p0',{type:'DUNGEON_GEAR_REPLY',offerId:id,accept:true})).toThrow('Only recipient');
  expect(()=>applyGameAction(s,'p1',{type:'DUNGEON_GEAR_CANCEL',offerId:id})).toThrow('Not your turn');
  expect(()=>applyGameAction(s,'p1',{type:'DUNGEON_GEAR_REPLY',offerId:id+1,accept:true})).toThrow('expired');
  expect(pool(s)).toEqual(initial);
 });
 it('decline and cancel close without mutation; offer IDs never reuse; expired confirmation rejected after opening or replacement',()=>{
  let {s,offer}=setup();const initial=pool(s);const gears=s.players.map(p=>p.gear);
  s=applyGameAction(s,'p0',offer);const one=s.gearOffer!.id;
  s=applyGameAction(s,'p1',{type:'DUNGEON_GEAR_REPLY',offerId:one,accept:false});expect(s.players.map(p=>p.gear)).toEqual(gears);
  s=applyGameAction(s,'p0',offer);const two=s.gearOffer!.id;expect(two).toBeGreaterThan(one);
  s=applyGameAction(s,'p0',{type:'DUNGEON_GEAR_CANCEL',offerId:two});expect(s.gearOffer).toBeNull();
  s=applyGameAction(s,'p0',offer);const three=s.gearOffer!.id;
  const source=s.deck.findIndex(c=>c.slot==='weapon');const nextWeapon=s.deck.splice(source,1)[0];s.players[0].hand.push(nextWeapon);
  s=applyGameAction(s,'p0',{type:'DUNGEON_CARD',cardId:nextWeapon.id});expect(publicGame(s).gearOffer).toBeNull();
  expect(()=>applyGameAction(s,'p1',{type:'DUNGEON_GEAR_REPLY',offerId:three,accept:true})).toThrow('expired');
  const reverted=setup();s=applyGameAction(reverted.s,'p0',reverted.offer);const four=s.gearOffer!.id;
  s=applyGameAction(s,'p0',{type:'DUNGEON_OPEN'});expect(publicGame(s).gearOffer).toBeNull();
  expect(()=>applyGameAction(s,'p1',{type:'DUNGEON_GEAR_REPLY',offerId:four,accept:true})).toThrow();
  expect(pool(s)).toEqual(initial);
 });
 it('auto turn opens the door or equips, never waits for a reply or creates an extra phase',()=>{
  let {s,offer}=setup(8);const initial=pool(s);s=applyGameAction(s,'p0',offer);
  let n=0;while(s.phase==='prepare'&&s.active===0&&n++<15)s=autoTurn(s);
  expect(n).toBeLessThan(15);expect(publicGame(s).gearOffer).toBeNull();expect(pool(s)).toEqual(initial);
 });
});

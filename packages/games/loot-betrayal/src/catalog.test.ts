
import {describe,it,expect} from 'vitest';
import {createGame,applyGameAction,publicGame,actor,autoTurn,deckCatalog,type State,type Card,type Door} from './index';
import {handTemplates,doorTemplates,gearSlots} from './cards';
const seeded=(initial:number)=>{let n=initial;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/2**32}};
const pool=(s:State)=>[...s.deck,...s.discard,...s.players.flatMap(p=>[...p.gear,...p.hand])].map(c=>c.id).sort();
function take(s:State,who:number,pick:(c:Card)=>boolean){
 const owner=s.players[who];const groups=[s.deck,s.discard,...s.players.map(p=>p.hand),...s.players.map(p=>p.gear)];
 for(const cards of groups){const i=cards.findIndex(pick);if(i>=0){const c=cards.splice(i,1)[0];owner.hand.push(c);return c}}
 throw Error('Card missing');
}
function openDoor(s:State,door:Door){s.doors=[door];return applyGameAction(s,s.players[s.active].id,{type:'DUNGEON_OPEN'})}
describe('original 168-card catalogue',()=>{
 it('has a distinct 96-card hand deck and 72-door library with balanced kinds',()=>{
  expect(deckCatalog).toEqual({hand:96,doors:72,monsters:42,total:168});
  expect(new Set(handTemplates.map(c=>c.en)).size).toBe(96);
  expect(new Set(handTemplates.map(c=>c.name)).size).toBe(96);
  expect(new Set(doorTemplates.map(d=>d.kind==='monster'?d.monster.en:d.kind==='encounter'?d.id:d.en)).size).toBe(72);
  for(const slot of gearSlots)expect(handTemplates.filter(c=>c.slot===slot).length).toBeGreaterThanOrEqual(4);
  for(const kind of ['boost','hex','aid'])expect(handTemplates.filter(c=>c.kind===kind).length).toBeGreaterThanOrEqual(16);
  expect(doorTemplates.filter(d=>d.kind==='trap')).toHaveLength(12);
  for(const count of [2,8]){const s=createGame(Array.from({length:count},(_,i)=>'p'+i),false,seeded(count));expect(pool(s)).toHaveLength(96);expect(new Set(pool(s)).size).toBe(96);expect(s.doors).toHaveLength(72);expect(publicGame(s).catalog.total).toBe(168);expect(publicGame(s)).not.toHaveProperty('doors')}
 });
 it('equips roles independently and replaces only the previous role',()=>{
  let s=createGame(['a','b'],true,seeded(10));const a=take(s,0,c=>c.trait==='merchant'),b=take(s,0,c=>c.trait==='guardian'),weapon=take(s,0,c=>c.slot==='weapon');const initial=pool(s);
  for(const c of [a,weapon,b])s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:c.id});
  expect(s.players[0].gear.map(c=>c.id).sort()).toEqual([weapon.id,b.id].sort());expect(s.discard.some(c=>c.id===a.id)).toBe(true);expect(pool(s)).toEqual(initial)
 });
 it('protects the relevant traps or grants extra treasure for every role',()=>{
  const scenarios=[['scout','level'],['guardian','gear'],['packer','hand']] as const;
  for(const [trait,effect] of scenarios){let s=createGame(['a','b'],true,seeded(12));s.players[0].level=3;const role=take(s,0,c=>c.trait===trait);s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:role.id});
   const weapon=take(s,0,c=>c.slot==='weapon');s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:weapon.id});
   const before=pool(s),n=s.players[0].hand.length;const next=openDoor(s,{kind:'trap',effect,count:1});
   expect(next.players[0].level).toBe(3);expect(next.players[0].hand).toHaveLength(n);expect(next.players[0].gear).toHaveLength(2);expect(next.events.at(-1)).toMatchObject({effect,value:0});expect(pool(next)).toEqual(before)
  }
  let s=createGame(['a','b'],true,seeded(21));const merchant=take(s,0,c=>c.trait==='merchant');s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:merchant.id});
  const result=openDoor(s,{kind:'loot',name:'test',count:2});expect(result.events.at(-1)?.value).toBe(3);expect(pool(result)).toEqual(pool(s));
 });
 it('unprotected traps discard the correct resource and never destroy the deck',()=>{
  for(const effect of ['level','hand','gear'] as const){let s=createGame(['a','b'],true,seeded(33));s.players[0].level=3;const weapon=take(s,0,c=>c.slot==='weapon');s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:weapon.id});const before=s.players[0].hand.length;const result=openDoor(s,{kind:'trap',effect,count:effect==='hand'?2:1});
   expect(pool(result)).toEqual(pool(s));expect(result.players[0].level).toBe(effect==='level'?2:3);expect(result.players[0].gear.length).toBe(effect==='gear'?0:1);expect(result.players[0].hand.length).toBe(before-(effect==='hand'?2:0));expect(result.events.at(-1)?.effect).toBe(effect);
  }
 });
 it('applies bonus draws and forced discards to the right players without exposing private identities',()=>{
  let s=createGame(['a','b','c'],true,seeded(41));const curse=take(s,1,c=>c.kind==='hex'&&c.effect==='discard');const aid=take(s,2,c=>c.kind==='aid'&&c.effect==='draw');const boost=take(s,0,c=>c.kind==='boost'&&c.effect==='draw');
  const lost=s.players[0].hand[0];s=openDoor(s,{kind:'monster',monster:{name:'M',en:'M',power:1,icon:'rat',reward:1}});
  const before=pool(s),a=s.players[0].hand.length,b=s.players[2].hand.length;
  s=applyGameAction(s,'b',{type:'DUNGEON_CARD',cardId:curse.id});expect(s.players[0].hand).toHaveLength(a-1);expect(s.discard.some(c=>c.id===lost.id)).toBe(true);expect(JSON.stringify(publicGame(s))).not.toContain(JSON.stringify(lost.en));
  s=applyGameAction(s,'c',{type:'DUNGEON_CARD',cardId:aid.id});expect(s.players[2].hand).toHaveLength(b);
  const c=s.players[0].hand.length;s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:boost.id});expect(s.players[0].hand).toHaveLength(c);expect(pool(s)).toEqual(before);
 });
 it('finishes short and standard games with 2–8 players, preserving every physical card',()=>{
  for(const count of [2,3,4,5,6,7,8])for(const quick of [true,false]){
   let s=createGame(Array.from({length:count},(_,i)=>'p'+i),quick,seeded(count*7+(quick?1:0))),n=0;const initial=pool(s);
   while(s.phase!=='finished'&&n++<3500){s=autoTurn(s);expect(pool(s)).toEqual(initial);expect(s.players.every(p=>p.level>=1&&p.hand.length<=7&&new Set(p.gear.map(c=>c.slot)).size===p.gear.length)).toBe(true)}
   expect(s.phase).toBe('finished');expect(s.players.find(p=>p.id===s.winner)?.level).toBe(s.target);
  }
 },20000);
});


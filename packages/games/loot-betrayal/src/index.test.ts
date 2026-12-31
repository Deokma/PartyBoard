import {describe,it,expect} from 'vitest';
import {createGame,applyGameAction,publicGame,actor,autoTurn,type State,type EncounterId} from './index';
const m={name:'Test',en:'Test',power:1,icon:'rat',reward:2};
function setup(){const s=createGame(['a','b','c'],true,()=>.4);s.doors=[{kind:'monster',monster:m}];return s}
describe('Loot & Betrayal',()=>{
 it('exposes only the authenticated player hand and never deck contents',()=>{const s=setup();const host=publicGame(s);expect(host.hand).toEqual([]);expect(host).not.toHaveProperty('deck');const a=publicGame(s,'a');const b=publicGame(s,'b');expect(a.hand).toEqual(s.players[0].hand);expect(b.hand).toEqual(s.players[1].hand);expect(a.hand.map(c=>c.id).some(id=>b.hand.some(c=>c.id===id))).toBe(false);expect(a.players.every(p=>!('hand' in p))).toBe(true)});
 it('checks ownership and turn, equips and replaces gear',()=>{let s=setup();s.players[0].hand=[{id:'one',kind:'gear',name:'A',en:'A',power:2,slot:'weapon',icon:''},{id:'two',kind:'gear',name:'B',en:'B',power:3,slot:'weapon',icon:''}];expect(()=>applyGameAction(s,'b',{type:'DUNGEON_CARD',cardId:'one'})).toThrow();expect(()=>applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:'missing'})).toThrow();s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:'one'});s=applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:'two'});expect(s.players[0].gear.map(c=>c.id)).toEqual(['two']);expect(s.discard.some(c=>c.id==='one')).toBe(true);expect(publicGame(s).players[0].power).toBe(4)});
 it('supports sequential assistance, sabotage and combat victory',()=>{let s=setup();s.players[1].hand=[{id:'help',kind:'aid',name:'A',en:'A',power:5,icon:''}];s.players[2].hand=[{id:'hex',kind:'hex',name:'B',en:'B',power:2,icon:''}];s=applyGameAction(s,'a',{type:'DUNGEON_OPEN'});expect(actor(s)).toBe('b');s=applyGameAction(s,'b',{type:'DUNGEON_CARD',cardId:'help'});expect(actor(s)).toBe('c');s=applyGameAction(s,'c',{type:'DUNGEON_CARD',cardId:'hex'});expect(actor(s)).toBe('a');expect(publicGame(s).combat).toMatchObject({heroPower:6,monsterPower:3});s=applyGameAction(s,'a',{type:'DUNGEON_FIGHT'});expect(s.players[0].level).toBe(2);expect(s.players[1].hand.length).toBe(2);expect(actor(s)).toBe('b')});
 it('requires a victory to reach final level and rejects postgame actions',()=>{let s=setup();s.players[0].level=3;s=applyGameAction(s,'a',{type:'DUNGEON_OPEN'});s=autoTurn(s);s=autoTurn(s);s=autoTurn(s);expect(s.winner).toBe('a');expect(s.phase).toBe('finished');expect(()=>applyGameAction(s,'a',{type:'DUNGEON_OPEN'})).toThrow()});
 it('automatic turns progress and preserve bounded hand counts',()=>{let s=createGame(['a','b'],true);for(let n=0;n<200&&s.phase!=='finished';n++){s=autoTurn(s);expect(s.players.every(p=>p.hand.length<=7&&p.level>=1)).toBe(true)}});
});
it('completes full games using only legal moves and bounded hands',()=>{for(const players of [2,3,5,6,7,8]){for(let game=0;game<12;game++){let s=createGame(Array.from({length:players},(_,i)=>'p'+i),true);let n=0;while(s.phase!=='finished'&&n++<2500){const id=actor(s),p=s.players.find(x=>x.id===id)!;if(s.phase==='prepare'){const gear=p.hand.find(c=>c.kind==='gear'&&c.power>(p.gear.find(g=>g.slot===c.slot)?.power??0));s=gear?applyGameAction(s,id,{type:'DUNGEON_CARD',cardId:gear.id}):autoTurn(s)}else if(s.phase==='resolve'){const c=publicGame(s).combat!;const boost=p.hand.find(x=>x.kind==='boost');s=c.heroPower<=c.monsterPower&&boost?applyGameAction(s,id,{type:'DUNGEON_CARD',cardId:boost.id}):applyGameAction(s,id,{type:c.heroPower>c.monsterPower?'DUNGEON_FIGHT':'DUNGEON_RETREAT'});}else{s=autoTurn(s)}expect(s.players.every(p=>p.hand.length<=7)).toBe(true)}expect(s.phase).toBe('finished');expect(s.players.find(p=>p.id===s.winner)?.level).toBe(s.target)}}});

function encounterGame(id:EncounterId,prepare?:(s:State)=>void){
 const s=createGame(['a','b','c'],true,()=>.4);
 s.doors=[{kind:'encounter',id}];prepare?.(s);
 return applyGameAction(s,'a',{type:'DUNGEON_OPEN'});
}
function cardPool(s:State){return [...s.deck,...s.discard,...s.players.flatMap(p=>[...p.gear,...p.hand])].map(c=>c.id).sort()}
describe('Original door encounters',()=>{
 it('exposes an event, never another private card, and validates the choice actor and phase',()=>{
  const s=encounterGame('trader');
  expect(s.phase).toBe('encounter');
  expect(actor(s)).toBe('a');
  expect(publicGame(s).encounter).toMatchObject({id:'trader',canRisk:true});
  expect(publicGame(s).hand).toEqual([]);
  expect(publicGame(s,'b').hand).toEqual(s.players[1].hand);
  expect(JSON.stringify(publicGame(s))).not.toContain(s.players[0].hand[0].id);
  expect(()=>applyGameAction(s,'b',{type:'DUNGEON_CHOICE',choice:'safe'})).toThrow('Not your turn');
  expect(()=>applyGameAction(s,'a',{type:'DUNGEON_CHOICE',choice:'bogus' as 'safe'})).toThrow('Invalid encounter choice');
  expect(()=>applyGameAction(s,'a',{type:'DUNGEON_FIGHT'})).toThrow();
  expect(()=>applyGameAction(setup(),'a',{type:'DUNGEON_CHOICE',choice:'safe'})).toThrow();
 });
 it('forge consumes only weakest equipped item and grants three draws',()=>{
  const s=encounterGame('forge',s=>{
   const player=s.players[0];
   for(const slot of ['weapon','armor']){
    const i=s.deck.findIndex(c=>c.slot===slot);
    player.gear.push(...s.deck.splice(i,1));
   }
  });
  const item=publicGame(s).encounter!.forgeItem!;
  const result=applyGameAction(s,'a',{type:'DUNGEON_CHOICE',choice:'risk'});
  expect(result.players[0].gear.map(c=>c.id)).not.toContain(item.id);
  expect(result.discard.map(c=>c.id)).toContain(item.id);
  expect(result.players[0].hand.length).toBe(6);
  expect(cardPool(result)).toEqual(cardPool(s));
  expect(result.events.at(-1)).toMatchObject({key:'encounter_forge_risk',value:3});
  expect(result.encounter).toBeNull();
 });
 it('sealed chest validates level cost and safer alternative',()=>{
  const weak=encounterGame('chest');
  expect(publicGame(weak).encounter?.canRisk).toBe(false);
  expect(()=>applyGameAction(weak,'a',{type:'DUNGEON_CHOICE',choice:'risk'})).toThrow('Encounter cost unavailable');
  const s=encounterGame('chest',s=>{s.players[0].level=2});
  const result=applyGameAction(s,'a',{type:'DUNGEON_CHOICE',choice:'risk'});
  expect(result.players[0].level).toBe(1);
  expect(result.players[0].hand.length).toBe(6);
  expect(cardPool(result)).toEqual(cardPool(s));
  expect(autoTurn(weak).players[0].level).toBe(1);
 });
 it('trader exchanges oldest card privately; empty hand disables exchange',()=>{
  const s=encounterGame('trader');
  const card=s.players[0].hand[0];
  const result=applyGameAction(s,'a',{type:'DUNGEON_CHOICE',choice:'risk'});
  expect(result.discard.map(c=>c.id)).toContain(card.id);
  expect(result.players[0].hand.length).toBe(4);
  expect(result.events.at(-1)).toMatchObject({key:'encounter_trader_risk',value:2});
  expect(result.events.at(-1)?.name).not.toContain(card.name);
  expect(cardPool(result)).toEqual(cardPool(s));
  const empty=encounterGame('trader',s=>{s.discard.push(...s.players[0].hand.splice(0))});
  expect(publicGame(empty).encounter!.canRisk).toBe(false);
  expect(()=>applyGameAction(empty,'a',{type:'DUNGEON_CHOICE',choice:'risk'})).toThrow();
  expect(autoTurn(empty).players[0].hand.length).toBe(0);
 });
 it('refuge lets the hero share with all players or keep two cards',()=>{
  const s=encounterGame('sanctuary');
  const shared=applyGameAction(s,'a',{type:'DUNGEON_CHOICE',choice:'risk'});
  expect(shared.players.map(p=>p.hand.length)).toEqual([4,5,4]); // next hero's normal draw already counted
  expect(cardPool(shared)).toEqual(cardPool(s));
  const personal=applyGameAction(s,'a',{type:'DUNGEON_CHOICE',choice:'safe'});
  expect(personal.players.map(p=>p.hand.length)).toEqual([5,4,3]);
  expect(cardPool(personal)).toEqual(cardPool(s));
 });
 it('all safe choices end the turn automatically without inventing cards or exposing targets',()=>{
  for(const id of ['forge','chest','trader','sanctuary'] as EncounterId[]){
   const s=encounterGame(id);
   const next=autoTurn(s);
   expect(next.phase).toBe('prepare');expect(actor(next)).toBe('b');
   expect(next.encounter).toBeNull();
   expect(cardPool(next)).toEqual(cardPool(s));
  }
 });
 it('auto-only games finish for all room sizes, preserving every card exactly once',()=>{
  for(const count of [2,3,5,8]){
   let seed=381+count;
   // Seeded starting shuffle; the engine's existing reshuffles can use Math.random.
   let s=createGame(Array.from({length:count},(_,i)=>'p'+i),true,()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32});
   const pool=cardPool(s);let n=0;
   while(s.phase!=='finished'&&n++<2500){
    s=autoTurn(s);
    expect(s.players.every(p=>p.hand.length<=7&&p.level>=1)).toBe(true);
    expect(cardPool(s)).toEqual(pool);
   }
   expect(s.phase).toBe('finished');
  }
 });
});

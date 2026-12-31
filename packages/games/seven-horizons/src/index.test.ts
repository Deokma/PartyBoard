import {describe,it,expect} from 'vitest';
import {actor,applyGameAction,autoTurn,autoRound,createGame,publicGame,score,buildCost} from './index';
function random(seed:number){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
describe('Seven Horizons',()=>{
 it('accepts either choice order, keeps private hands and lock selections secret, rotates actual hands after reveal',()=>{
  const s=createGame(['a','b','c'],true,random(2)), card=s.players[2].hand[0], a=s.players[0].hand[0],b=s.players[1].hand[0];
  const t=applyGameAction(s,'c',{type:'HORIZON_CHOOSE',cardId:card.id,mode:'salvage'});
  expect(t.round).toBe(1);expect(actor(t)).toBe('a');expect(publicGame(t,'c').private?.choice?.cardId).toBe(card.id);
  expect(publicGame(t,'a').private?.hand.map(x=>x.id)).not.toContain(card.id);
  // Match a complete JSON string value, not an accidental substring of a random draft UUID.
  expect(JSON.stringify(publicGame(t))).not.toContain(JSON.stringify(card.id));
  expect(()=>applyGameAction(t,'c',{type:'HORIZON_CHOOSE',cardId:card.id,mode:'salvage'})).toThrow();
  expect(()=>applyGameAction(t,'a',{type:'HORIZON_CHOOSE',cardId:b.id,mode:'salvage'})).toThrow();
  const u=applyGameAction(applyGameAction(t,'a',{type:'HORIZON_CHOOSE',cardId:a.id,mode:'salvage'}),'b',{type:'HORIZON_CHOOSE',cardId:b.id,mode:'salvage'});
  expect(u.round).toBe(2);expect(u.players[0].hand.map(x=>x.id)).toEqual(s.players[2].hand.slice(1).map(x=>x.id));expect(u.events).toHaveLength(3);expect(u.players.every(p=>p.coins===7)).toBe(true)
 });
 it('shared timeout resolves only the current draft, preserving locked choices and single-player auto-turn behavior',()=>{
  let s=createGame(['a','b','c','d','e'],true,random(73));
  const id=s.players[2].hand[0].id;
  s=applyGameAction(s,'c',{type:'HORIZON_CHOOSE',cardId:id,mode:'salvage'});
  const partial=autoTurn(s);
  expect(partial.round).toBe(1);expect(partial.players.filter(p=>p.choice)).toHaveLength(2);
  const next=autoRound(s);
  expect(next.round).toBe(2);expect(next.events).toHaveLength(5);
  expect(next.events.find(e=>e.player==='c')).toMatchObject({card:{id},mode:'salvage'});
  expect(next.players.every(p=>p.choice===null&&p.hand.length===3)).toBe(true);
  expect(s.players.filter(p=>p.choice)).toHaveLength(1);
  let finished=next;for(let i=0;i<8;i++)finished=autoRound(finished);
  expect(finished.phase).toBe('finished');expect(finished.events).toHaveLength(45);
  expect(autoRound(finished)).toBe(finished)
 });
 it('rejects unaffordable construction and does not mutate original',()=>{
  const s=createGame(['a','b'],false,random(1)),p=s.players[0];p.coins=0;
  const priced=p.hand.find(c=>buildCost(p,c)>0)!;expect(priced).toBeDefined();
  expect(()=>applyGameAction(s,'a',{type:'HORIZON_CHOOSE',cardId:priced.id,mode:'build'})).toThrow('Not enough coins');expect(p.choice).toBeNull()
 });
 it('completes all eras for 2–8 with conserved unique cards, stable nonnegative funds and score totals',()=>{
  for(let count=2;count<=8;count++)for(let seed=1;seed<=6;seed++)for(const short of [true,false]){
   let s=createGame(Array.from({length:count},(_,i)=>'p'+i),short,random(seed));
   let steps=0;while(s.phase!=='finished'&&steps<120){s=autoTurn(s);steps++;expect(s.players.every(p=>p.coins>=0)).toBe(true)}
   expect(s.phase).toBe('finished');expect(steps).toBe(count*(short?3:4)*3);expect(s.winners.length).toBeGreaterThan(0);
   const used=[...s.discard,...s.players.flatMap(p=>p.built)];
   expect(used.length).toBe(count*(short?4:5)*3);expect(new Set(used.map(c=>c.id)).size).toBe(used.length);
   expect(s.players.every(p=>p.hand.length===0&&score(p).total>=0)).toBe(true);
  }
 });
});

import {it, expect} from 'vitest';
import * as tiles from '../../packages/games/tile-kingdom/src';
import * as island from '../../packages/games/island-traders/src';
import * as loot from '../../packages/games/loot-betrayal/src';
import * as court from '../../packages/games/crown-conspiracy/src';
import * as horizon from '../../packages/games/seven-horizons/src';

const fixed = () => .5;

it('scores the west-facing cap immediately and returns the follower', () => {
  const s = tiles.createGame(['a','b']);
  s.board = [{tileId:'city-cap',x:0,y:0,rotation:1}];
  const cap = {tileId:'city-cap',x:1,y:0,rotation:3};
  expect(tiles.isLegalPlacement(s.board,cap.tileId,{...cap,rotation:0})).toBe(false);
  expect(tiles.isLegalPlacement(s.board,cap.tileId,cap)).toBe(true);
  s.board.push(cap);
  s.lastPlaced = cap;
  s.phase = 'meeple';
  s.deck = ['abbey'];
  const next = tiles.applyGameAction(s,'a',{type:'PLACE_MEEPLE',featureId:'c'});
  expect(next.players[0]).toMatchObject({score:4,meeples:7});
});

it('harvests one grain on eight and upgrades the outpost for one extra point', () => {
  let s = island.createGame(['a','b'],true,fixed);
  const field = s.island.tiles.find(t=>t.terrain==='grain')!;
  field.number = 8;
  const vertex = field.vertices[0];
  s.buildings[vertex] = {owner:'a',kind:'outpost'};
  s.phase = 'roll';
  s.players[0].resources.ore = 2;
  s.players[0].resources.grain = 1;
  s.bank.ore -= 2;
  s.bank.grain--;
  const rolls = [.4,.7];
  s = island.applyGameAction(s,'a',{type:'ISLAND_ROLL'},()=>rolls.shift()!);
  expect(s.players[0].resources.grain).toBe(2);
  expect(island.scores(s)[0].total).toBe(1);
  s = island.applyGameAction(s,'a',{type:'ISLAND_TOWN',vertex});
  expect(island.scores(s)[0]).toMatchObject({total:2,resources:0});
});

it('beats the goblin with pan and elixir after a pass', () => {
  let s = loot.createGame(['a','b'],true,fixed);
  const take = (name:string) => { const pile = [s.deck,...s.players.map(p=>p.hand)].find(cards=>cards.some(c=>c.en===name))!; return pile.splice(pile.findIndex(c=>c.en===name),1)[0]; };
  const pan = take('Frying pan of vengeance'), drink = take('Suspicious elixir');
  s.players[0].hand = [pan,drink];
  s.doors = s.doors.filter(d=>d.kind==='monster' && d.monster.en==='Complaining goblin');
  const use = (card:loot.Card)=>loot.applyGameAction(s,'a',{type:'DUNGEON_CARD',cardId:card.id});
  expect(()=>use(drink)).toThrow();
  s = use(pan);
  s = loot.applyGameAction(s,'a',{type:'DUNGEON_OPEN'});
  s = loot.applyGameAction(s,'b',{type:'DUNGEON_PASS'});
  expect(loot.publicGame(s).combat).toMatchObject({heroPower:3,monsterPower:5});
  s = use(drink);
  expect(loot.publicGame(s).combat?.heroPower).toBe(6);
  s = loot.applyGameAction(s,'a',{type:'DUNGEON_FIGHT'});
  expect(s.players[0].level).toBe(2);
  expect(s.players[0].hand).toHaveLength(2);
});

it('funds the residence through the Broker and coin income', () => {
  let s = court.createGame(['a','b'],true,fixed);
  s.available = ['broker','mason'];
  const palace = s.deck.splice(s.deck.findIndex(c=>c.template==='palace'),1)[0];
  s.players[0].hand = [palace];
  s = court.applyGameAction(s,'a',{type:'COURT_DRAFT',role:'broker'});
  s = court.applyGameAction(s,'b',{type:'COURT_DRAFT',role:'mason'});
  expect(s.players[0].coins).toBe(4);
  s = court.applyGameAction(s,'a',{type:'COURT_INCOME',choice:'coins'});
  s = court.applyGameAction(s,'a',{type:'COURT_BUILD',cardId:palace.id});
  expect(s.players[0].coins).toBe(1);
  expect(court.score(s,s.players[0]).city).toBe(5);
});

it('prices both stone cards at one after building a kiln', () => {
  const s = horizon.createGame(['a','b','c','d'],false,fixed);
  const card = (name:string)=>s.players.flatMap(p=>p.hand).find(c=>c.template===name)!;
  const p = s.players[0];
  expect(horizon.buildCost(p,card('kiln'))).toBe(0);
  p.built.push(card('kiln'));
  expect(horizon.buildCost(p,card('festival'))).toBe(1);
  expect(horizon.buildCost(p,card('watch'))).toBe(1);
  p.built.push(card('festival'));
  p.coins = 6;
  expect(horizon.score(p)).toMatchObject({printed:3,treasury:2});
});

import {describe,it,expect} from 'vitest';
import {parseClientMessage,DUNGEON_HEROES,resolveDungeonHeroes} from './index';
describe('wire protocol',()=>{
  it('accepts versioned authenticated messages',()=>expect(parseClientMessage({v:1,type:'AUTH',token:'session'})).toEqual({v:1,type:'AUTH',token:'session'}));
  it('validates placement',()=>{expect(parseClientMessage({v:1,type:'ACTION',id:'1',revision:4,action:{type:'PLACE_TILE',x:-3,y:2,rotation:3}}).type).toBe('ACTION');expect(()=>parseClientMessage({v:1,type:'ACTION',id:'1',revision:4,action:{type:'PLACE_TILE',x:0,y:0,rotation:4}})).toThrow()});
  it('rejects forged arbitrary actions and bad settings',()=>{for(const action of [{type:'SCORE',score:999},{type:'SETTINGS',timerSeconds:-1},{type:'PLACE_TILE',x:0,y:1.5,rotation:1}])expect(()=>parseClientMessage({v:1,type:'ACTION',id:'1',revision:0,action})).toThrow()});
  it('rejects missing and malformed inputs',()=>{for(const m of [null,[],{}, {v:2,type:'AUTH',token:'a'},{v:1,type:'ACTION',id:'x',revision:-1,action:{type:'END_TURN'}}])expect(()=>parseClientMessage(m)).toThrow()});
});

it('validates court actions and rejects invalid secret roles or income choices',()=>{const msg=(action:unknown)=>({v:1,type:'ACTION',id:'court',revision:0,action});expect(parseClientMessage(msg({type:'COURT_DRAFT',role:'regent'}))).toMatchObject({action:{type:'COURT_DRAFT',role:'regent'}});expect(parseClientMessage(msg({type:'COURT_MARK',role:null}))).toMatchObject({action:{role:null}});for(const action of [{type:'COURT_DRAFT',role:'unknown'},{type:'COURT_INCOME',choice:'infinite'},{type:'COURT_BUILD',cardId:''},{type:'COURT_DISCARD',cardId:42}])expect(()=>parseClientMessage(msg(action))).toThrow()});
it('validates island coordinates, resource offers, and bounded quantities',()=>{const msg=(action:unknown)=>({v:1,type:'ACTION',id:'island',revision:0,action});expect(parseClientMessage(msg({type:'ISLAND_OFFER',target:null,give:{wood:1},want:{clay:2}}))).toMatchObject({action:{type:'ISLAND_OFFER',give:{wood:1}}});for(const action of [{type:'ISLAND_OFFER',target:null,give:{wood:-1},want:{clay:2}},{type:'ISLAND_OFFER',target:null,give:{diamonds:1},want:{clay:1}},{type:'ISLAND_ACCEPT',offerId:0},{type:'ISLAND_ROAD',edge:''},{type:'ISLAND_BANK_TRADE',give:'wood',want:'wood'}])expect(()=>parseClientMessage(msg(action))).toThrow()});it('validates simultaneous draft identity and bounded choices',()=>{const msg=(action:unknown)=>({v:1,type:'ACTION',id:'h',revision:0,action});const good={type:'HORIZON_CHOOSE',cardId:'e1-2',mode:'build',draftId:'match',era:1,round:1};expect(parseClientMessage(msg(good))).toMatchObject({action:good});for(const action of [{...good,mode:'steal'},{...good,draftId:''},{...good,era:4},{...good,round:0},{...good,cardId:''}])expect(()=>parseClientMessage(msg(action))).toThrow()});

it('allows optional Tile Kingdom expansion settings and only known special figures',()=>{
  const msg=(action:unknown)=>({v:1,type:'ACTION',id:'dlc',revision:0,action});
  expect(parseClientMessage(msg({type:'SETTINGS',inns:true,traders:true}))).toMatchObject({action:{inns:true,traders:true}});
  expect(parseClientMessage(msg({type:'PLACE_MEEPLE',featureId:'f',piece:'pig'}))).toMatchObject({action:{piece:'pig'}});
  for(const action of [{type:'SETTINGS',inns:'true'},{type:'PLACE_MEEPLE',featureId:'f',piece:'king'},{type:'PLACE_TILE',x:115,y:0,rotation:0}])expect(()=>parseClientMessage(msg(action))).toThrow();
});

it('validates explicit dungeon encounter decisions',()=>{
 const msg=(action:unknown)=>({v:1,type:'ACTION',id:'encounter',revision:0,action});
 for(const choice of ['safe','risk'])expect(parseClientMessage(msg({type:'DUNGEON_CHOICE',choice}))).toMatchObject({action:{type:'DUNGEON_CHOICE',choice}});
 for(const choice of [undefined,null,42,'win'])expect(()=>parseClientMessage(msg({type:'DUNGEON_CHOICE',choice}))).toThrow();
});

it('only parses fixed cosmetic hero IDs and preserves valid legacy choices',()=>{
 const message=(hero:unknown)=>({v:1,type:'ACTION',id:'hero',revision:0,action:{type:'DUNGEON_HERO',hero}});
 for(const hero of DUNGEON_HEROES)expect(parseClientMessage(message(hero))).toMatchObject({action:{hero}});
 for(const hero of [null,undefined,'unknown','Knight',1,{}])expect(()=>parseClientMessage(message(hero))).toThrow();
 const players=resolveDungeonHeroes([{color:'red'},{color:'blue',dungeonHero:'knight'},{color:'#aaaaaa'}]);
 expect(players[1].dungeonHero).toBe('knight');expect(new Set(players.map(p=>p.dungeonHero)).size).toBe(3);
 expect(resolveDungeonHeroes(players)).toEqual(players);
});

it('validates strictly scoped equipment trade protocol actions',()=>{
 const make=(action:unknown)=>({v:1,type:'ACTION',id:'trade',revision:0,action});
 for(const action of [{type:'DUNGEON_GEAR_OFFER',target:'p',give:'a',want:'b'},{type:'DUNGEON_GEAR_REPLY',offerId:1,accept:true},{type:'DUNGEON_GEAR_REPLY',offerId:2,accept:false},{type:'DUNGEON_GEAR_CANCEL',offerId:2}])expect(parseClientMessage(make(action))).toMatchObject({action});
 for(const action of [{type:'DUNGEON_GEAR_OFFER',target:'p',give:'a',want:'a'},{type:'DUNGEON_GEAR_REPLY',offerId:0,accept:true},{type:'DUNGEON_GEAR_REPLY',offerId:1,accept:'yes'},{type:'DUNGEON_GEAR_CANCEL',offerId:'1'}])expect(()=>parseClientMessage(make(action))).toThrow();
});

it('accepts only named tile lobby colors',()=>{const msg=(color:unknown)=>({v:1,type:'ACTION',id:'color',revision:0,action:{type:'TILE_COLOR',color}});expect(parseClientMessage(msg('teal'))).toMatchObject({action:{color:'teal'}});for(const color of [null,undefined,'unknown','#abcdef','RED'])expect(()=>parseClientMessage(msg(color))).toThrow()});

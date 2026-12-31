import {describe,it,expect} from 'vitest';
import {createGame,applyGameAction,publicGame,autoTurn,actor,type State,type Card,type Monster,type Door} from './index';
import {handTemplates,doorTemplates} from './cards';
import {abilityText,gearPower,describeAbility} from './abilities';
const card=(props:Partial<Card>):Card=>({id:'c',name:'Карта',en:'Card',power:2,kind:'gear',icon:'',...props});
const enemy=(props:Partial<Monster>={}):Monster=>({name:'Монстр',en:'Enemy',power:6,reward:2,icon:'rat',...props});
const doAction=(s:State,who:string,type:'DUNGEON_OPEN'|'DUNGEON_PASS'|'DUNGEON_FIGHT'|'DUNGEON_RETREAT')=>applyGameAction(s,who,{type});
const play=(s:State,who:string,c:Card)=>applyGameAction(s,who,{type:'DUNGEON_CARD',cardId:c.id});
function setup(){return createGame(['a','b','c'],true,()=>.4)}
function door(s:State,d:Door){s.doors=[d];return doAction(s,'a','DUNGEON_OPEN')}
function fight(s:State,m:Monster){return door(s,{kind:'monster',monster:m})}
function pass(s:State){while(s.phase==='response')s=doAction(s,actor(s),'DUNGEON_PASS');return s}
describe('original ability catalogue',()=>{
 it('keeps 168 stable identities and localizes every real effect',()=>{
  const keys=new Set<string>();
  for(const c of handTemplates){if(c.ability)keys.add(c.ability);if(c.effect)keys.add(c.effect)}
  for(const door of doorTemplates){if(door.kind==='monster'&&door.monster.ability)keys.add(door.monster.ability);if(door.kind==='trap'&&door.ability)keys.add(door.ability)}
  expect(keys.size).toBe(Object.keys(abilityText).length);expect(keys.size).toBe(33);
  for(const key of Object.keys(abilityText) as (keyof typeof abilityText)[]){expect(describeAbility(key,true)).toBeTruthy();expect(describeAbility(key,false)).toBeTruthy()}
  expect(handTemplates.length+doorTemplates.length).toBe(168);
 });
 it('conditional gear, level thresholds, species and equipment pairs actually modify strength',()=>{
  const weapon=card({slot:'weapon',ability:'pairArmor'}),armor=card({id:'armor',slot:'armor',ability:'pairHead'}),head=card({id:'head',slot:'head',ability:'pairBoots'}),boots=card({id:'boots',slot:'boots',ability:'novice'});
  expect(gearPower({level:1,gear:[weapon]})).toBe(3);
  expect(gearPower({level:1,gear:[weapon,armor,head,boots]})).toBe(14);
  expect(gearPower({level:4,gear:[weapon,armor,head,boots]})).toBe(15);
  expect(gearPower({level:4,gear:[card({slot:'weapon',ability:'veteran'})]})).toBe(8);
  expect(gearPower({level:1,gear:[card({slot:'weapon',ability:'undeadHunter'})]},enemy({icon:'skull'}))).toBe(6);
  expect(gearPower({level:1,gear:[card({slot:'weapon',ability:'dragonHunter'})]},enemy({icon:'demon'}))).toBe(6);
  expect(gearPower({level:1,gear:[card({slot:'weapon',ability:'dragonHunter'})]},enemy())).toBe(3);
 });
 it('monster powers depend on public gear and level, legacy monster remains unchanged',()=>{
  let s=setup();s.players[0].gear=[card({ability:'dragonHunter',slot:'weapon'})];s.players[0].level=4;
  const cases=[['unarmored',2],['unhelmed',2],['fury',3],[undefined,0]] as const;
  for(const [ability,n] of cases){const b=publicGame(fight(s,enemy({icon:'dragon',ability}))).combat!;expect(b.heroPower).toBe(9);expect(b.monsterPower).toBe(6+n);expect(b.gearBonus).toBe(3);expect(b.monsterBonus).toBe(n)}
  s.players[0].gear.push(card({id:'armor',slot:'armor'}));expect(publicGame(fight(s,enemy({ability:'unarmored'}))).combat!.monsterBonus).toBe(0);
 });
 it('comeback, weaken and sap change actual combat power and reject forged/wrong-phase/replayed boosts',()=>{
  let s=setup();const sap=card({kind:'hex',effect:'sap',power:2,id:'sap'}),weaken=card({kind:'boost',effect:'weaken',power:2,id:'weak'}),comeback=card({kind:'boost',effect:'comeback',power:2,id:'come'});
  s.players[1].hand=[sap];s.players[0].hand=[weaken,comeback];s.players[0].level=3;
  expect(()=>play(s,'a',weaken)).toThrow();s=fight(s,enemy({power:6}));
  expect(()=>play(s,'b',comeback)).toThrow();s=play(s,'b',sap);
  expect(publicGame(s).combat).toMatchObject({heroPower:1,monsterPower:8});s=doAction(s,'c','DUNGEON_PASS');
  s=play(s,'a',comeback);expect(publicGame(s).combat).toMatchObject({heroPower:5,monsterPower:8});
  s=play(s,'a',weaken);expect(publicGame(s).combat).toMatchObject({heroPower:7,monsterPower:6});expect(s.events.at(-1)?.impact).toEqual({hero:2,monster:-2});
  s.players[0].hand.push(weaken);expect(()=>play(s,'a',weaken)).toThrow('Boost already used');
  s=JSON.parse(JSON.stringify(s));expect(publicGame(s).combat?.usedBoostIds).toContain(weaken.id);
  expect(doAction(s,'a','DUNGEON_FIGHT').players[0].level).toBe(4);
 });
 it('changes reward and doubles helper payment, tax cannot take reward below one',()=>{
  let s=setup();const tax=card({kind:'hex',effect:'tax',id:'tax'}),helper=card({kind:'aid',effect:'doubleAid',id:'helper',power:3}),plunder=card({kind:'boost',effect:'plunder',id:'plunder',power:5});
  s.players[0].hand=[plunder];s.players[1].hand=[tax];s.players[2].hand=[helper];
  s=fight(s,enemy({ability:'rich',power:1}));expect(publicGame(s).combat!.reward).toBe(3);
  s=play(s,'b',tax);expect(s.events.at(-1)?.outcome?.rewardChange).toBe(-1);expect(publicGame(s).combat!.reward).toBe(2);
  s=play(s,'c',helper);s=play(s,'a',plunder);expect(publicGame(s).combat!.reward).toBe(3);
  s=doAction(s,'a','DUNGEON_FIGHT');expect(s.events.at(-1)?.outcome).toMatchObject({reward:3,helperDraw:2});expect(s.players[2].hand.length).toBe(2);
  s=setup();s.players[1].hand=[tax];s=fight(s,enemy({reward:1}));s=play(s,'b',tax);expect(publicGame(s).combat!.reward).toBe(1);expect(s.events.at(-1)?.outcome?.rewardChange).toBe(0);
 });
 it('guard protects level but not expensive monster penalties; salvage allows retreat from relentless',()=>{
  let s=setup();const guard=card({kind:'boost',effect:'guard',id:'guard',power:1}),other=card({kind:'boost',id:'other'});s.players[0].hand=[guard,other];s.players[0].level=3;
  s=pass(fight(s,enemy({power:18,ability:'costly'})));s=play(s,'a',guard);expect(publicGame(s).combat).toMatchObject({lossLevel:0,lossHand:1,guarded:true});
  s=doAction(s,'a','DUNGEON_FIGHT');expect(s.players[0].level).toBe(3);expect(s.players[0].hand).toEqual([]);expect(s.events.at(-1)?.outcome).toMatchObject({lostLevel:0,discard:1,guarded:true});
  s=setup();const salvage=card({kind:'boost',effect:'salvage',id:'salvage'});s.players[0].hand=[salvage];s=pass(fight(s,enemy({ability:'relentless'})));expect(publicGame(s).combat!.retreatDraw).toBe(0);s=play(s,'a',salvage);expect(publicGame(s).combat!.retreatDraw).toBe(1);s=doAction(s,'a','DUNGEON_RETREAT');expect(s.events.at(-1)?.outcome?.draw).toBe(1);
 });
 it('gear protection, treasure sense and variable traps act on actual resources',()=>{
  let s=setup();s.players[0].gear=[card({slot:'armor',ability:'wardHand'})];let next=door(s,{kind:'trap',effect:'hand',count:2});expect(next.events.at(-1)?.value).toBe(0);
  s.players[0].gear=[card({slot:'armor',ability:'wardLevel'})];s.players[0].level=3;next=door(s,{kind:'trap',effect:'level'});expect(next.players[0].level).toBe(3);
  s.players[0].gear=[card({slot:'armor',ability:'wardGear'})];next=door(s,{kind:'trap',effect:'gear'});expect(next.players[0].gear).toHaveLength(1);
  s.players[0].gear=[card({slot:'head',ability:'treasureSense'}),card({slot:'charm',ability:'treasureSense'})];next=door(s,{kind:'loot',count:2});expect(next.events.at(-1)?.value).toBe(3);
  s.players[0].gear=[];s.players[0].level=1;
  for(const [ability,effect,value] of [['lowFloor','level',1],['looseDebris','gear',1],['loadedPocket','hand',1],['audit','hand',0]] as const){next=door(s,{kind:'trap',effect,ability,count:2});expect(next.events.at(-1)).toMatchObject({effect:'hand',value})}
  s.players[0].gear=[card({slot:'weapon',power:1,id:'small'}),card({slot:'armor',power:4,id:'large'})];
  next=door(s,{kind:'trap',effect:'gear',ability:'corrode'});expect(next.players[0].gear.map(c=>c.id)).toEqual(['small']);
  next=doAction(pass(fight(s,enemy({ability:'shatter',power:99}))), 'a','DUNGEON_FIGHT');expect(next.players[0].gear.map(c=>c.id)).toEqual(['large']);
 });
 it('old serialized fight and anonymous hands remain valid; no hidden card metadata leaks',()=>{
  let s=setup();const privateName=s.players[1].hand[0].en;const before=s.players[1].hand[0].id;
  s=pass(fight(s,enemy({power:1})));s=JSON.parse(JSON.stringify(s));
  for(const c of [...s.players.flatMap(p=>p.hand),...s.players.flatMap(p=>p.gear)]){delete c.effect;delete c.ability}
  expect(publicGame(s).combat).toMatchObject({reward:2,retreatDraw:1,guarded:false,usedBoostIds:[]});
  expect(JSON.stringify(publicGame(s,'a'))).not.toContain(before);expect(JSON.stringify(publicGame(s))).not.toContain(privateName);
  expect(autoTurn(s).phase).toBe('prepare');
 });
});

it('completes mixed interactive games for every seat count while preserving hidden hands and physical cards',()=>{
 for(let seats=2;seats<=8;seats++){
  let seed=seats*9175;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
  let state=createGame(Array.from({length:seats},(_,i)=>'p'+i),true,rng),steps=0,interventions=0;
  const pool=(s:State)=>[...s.deck,...s.discard,...s.players.flatMap(p=>[...p.gear,...p.hand])].map(c=>c.id).sort();const original=pool(state);
  while(state.phase!=='finished'&&steps++<5000){
   const who=actor(state),p=state.players.find(x=>x.id===who)!;const choice=rng();
   const response=state.phase==='response'&&choice<.45?p.hand.find(c=>c.kind===(choice<.30?'aid':'hex')):undefined;
   if(response){state=play(state,who,response);interventions++}else state=autoTurn(state);
   expect(pool(state)).toEqual(original);expect(state.players.every(p=>p.hand.length<=7&&p.level>=1)).toBe(true);
   expect(publicGame(state).hand).toEqual([]);expect(publicGame(state).players.every(p=>!('hand' in p))).toBe(true);
  }
  expect(state.phase).toBe('finished');expect(interventions).toBeGreaterThan(0);
 }
},15000);
it('rich loot and help rewards go only to the involved heroes; the next passer receives the ordinary turn draw, including at the hand cap',()=>{
 for(const seats of [3,4])for(const full of [false,true])for(const double of [false,true]){
  const ids=['a','b','c','d'].slice(0,seats);let state=createGame(ids,false,()=>.4);
  state.players[0].level=2;state.players[0].gear=[card({id:'hero-test-gear',slot:'weapon',power:8})];
  const helper=card({kind:'aid',id:'helper-test-card',effect:double?'doubleAid':undefined,power:2});
  state.players[2].hand[0]=helper;
  if(full)for(const p of state.players)while(p.hand.length<7)p.hand.push(state.deck.pop()!);
  const old=state.players.map(p=>p.hand.map(c=>c.id)),deckBefore=state.deck.length;
  state=fight(state,enemy({power:1,reward:2,ability:'rich'}));state=doAction(state,'b','DUNGEON_PASS');state=play(state,'c',helper);
  if(seats===4)state=doAction(state,'d','DUNGEON_PASS');
  state=doAction(state,'a','DUNGEON_FIGHT');
  const helperCount=double?2:1,after=state.players.map(p=>p.hand.map(c=>c.id));
  expect(state.events.at(-1)?.outcome).toEqual({reward:3,helperDraw:helperCount});
  expect(state.deck.length).toBe(deckBefore-3-helperCount-1);
  expect(after[0].filter(id=>!old[0].includes(id))).toHaveLength(3);
  expect(after[1].filter(id=>!old[1].includes(id))).toHaveLength(1);
  expect(after[2].filter(id=>!old[2].includes(id))).toHaveLength(helperCount);
  expect(after[2]).not.toContain(helper.id);
  if(seats===4)expect(after[3]).toEqual(old[3]);
  expect(after[0].length).toBe(Math.min(7,old[0].length+3));
  expect(after[1].length).toBe(Math.min(7,old[1].length+1));
  expect(after[2].length).toBe(Math.min(7,old[2].length-1+helperCount));
 }
});

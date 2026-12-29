import {it, expect} from 'vitest';
import {createGame, publicGame, applyGameAction, type Card} from '../../../packages/games/loot-betrayal/src/index';
import {battleOutlook, gearOutlook} from './dungeonOutlook';

const make=(kind:Card['kind'], power:number, slot?:Card['slot']):Card=>({
  id:kind+power, kind, slot, power, name:'карта',en:'card',icon:''
});

it('previews the lost power when replacing stronger gear',()=>{
  const game=createGame(['a','b']);
  const old=make('gear',3,'weapon'),other=make('gear',2,'armor'),pan=make('gear',2,'weapon');
  game.players[0].gear=[old,other];
  game.players[0].hand=[pan];
  const preview=gearOutlook(publicGame(game).players[0],pan);
  expect(preview).toEqual({replaced:old,delta:-1,power:5});
  const after=applyGameAction(game,'a',{type:'DUNGEON_CARD',cardId:pan.id});
  expect(publicGame(after).players[0].power).toBe(preview.power);
});

it('tracks both sides, a lost tie and a final boost through the real turn',()=>{
  let game=createGame(['a','b','c']);
  game.doors=[{kind:'monster',monster:{name:'монстр',en:'monster',reward:2,power:2,icon:'rat'}}];
  game.players[1].hand=[make('aid',4)];
  game.players[2].hand=[make('hex',3)];
  game.players[0].hand=[make('boost',3)];
  game=applyGameAction(game,'a',{type:'DUNGEON_OPEN'});
  for(const index of [1,2,0]){
    const p=game.players[index],card=p.hand[0];
    const before=battleOutlook(publicGame(game).combat!,card);
    game=applyGameAction(game,p.id,{type:'DUNGEON_CARD',cardId:card.id});
    expect(battleOutlook(publicGame(game).combat!)).toEqual(before);
    if(index===2) expect(before).toEqual({hero:5,monster:5,winning:false,needed:1});
  }
  expect(battleOutlook(publicGame(game).combat!).winning).toBe(true);
  expect(applyGameAction(game,'a',{type:'DUNGEON_FIGHT'}).players[0].level).toBe(2);
});

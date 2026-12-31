import {describe,it,expect} from 'vitest';
import {tilePieceChoices,placePieceLabels,pieceReasonLabels} from './tileDlc';
import type {GamePlayer,PublicGame} from '../../../packages/games/tile-kingdom/src/index';
const player:GamePlayer={id:'a',score:0,meeples:7,large:true,builder:true,pig:true};
const game:Pick<PublicGame,'expansions'|'meepleOptions'|'pieceOptions'>={expansions:{inns:true,traders:true},meepleOptions:['r'],pieceOptions:{normal:['r'],large:['r']}};
describe('DLC piece availability',()=>{
 it('keeps builder and pig visible while explaining their restrictions',()=>{
  expect(tilePieceChoices(game,player,false)).toEqual([
    {piece:'normal',available:true,reason:'ready'},{piece:'large',available:true,reason:'ready'},
    {piece:'builder',available:false,reason:'own-city-road'},{piece:'pig',available:false,reason:'own-field'}
  ]);
 });
 it('explains empty reserve, deployed pieces, simplified fields, and legal special placement',()=>{
  const choices=tilePieceChoices({...game,pieceOptions:{builder:['r'],pig:['f']}},{...player,meeples:0,large:false},true);
  expect(choices.map(c=>c.reason)).toEqual(['empty','deployed','ready','simplified']);
  expect(tilePieceChoices({...game,pieceOptions:{pig:['f']}},player,false).at(-1)).toMatchObject({piece:'pig',available:true});
  expect(tilePieceChoices({meepleOptions:['c']},player,false)).toEqual([{piece:'normal',available:true,reason:'ready'}]);
  expect(tilePieceChoices({...game,pieceOptions:{}},player,false)[0]?.reason).toBe('no-feature');
  for(const lang of ['ru','en'] as const){expect(placePieceLabels[lang].builder).not.toBe(placePieceLabels[lang].pig);expect(pieceReasonLabels[lang]['own-field'].length).toBeGreaterThan(0);}
 });
});

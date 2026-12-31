import {describe,it,expect} from 'vitest';
import {tileInteractionKey} from './tileInteraction';
import type {PublicGame} from '../../../packages/games/tile-kingdom/src/index';
describe('Tile Kingdom interaction identity',()=>{
 it('resets after a same-player same-tile builder extra turn but not after unrelated changes',()=>{
  const before:Pick<PublicGame,"currentPlayer"|"currentTile"|"phase"|"board">={currentPlayer:'a',currentTile:'straight',phase:'tile',board:[{tileId:'straight',x:0,y:0,rotation:0}]};
  const after={...before,board:[...before.board,{tileId:'straight',x:0,y:1,rotation:0}]};
  expect(tileInteractionKey(after)).not.toEqual(tileInteractionKey(before));
  expect(tileInteractionKey({...before,board:before.board.map(t=>({...t}))})).toEqual(tileInteractionKey(before));
  expect(tileInteractionKey({...before,phase:'meeple'})).not.toEqual(tileInteractionKey(before));
 });
});

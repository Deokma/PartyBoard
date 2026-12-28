import {describe,it,expect} from 'vitest';
import {scoreNodes,scoreContextTiles,scoreColors} from './scoreGeometry';
import type {PlacedTile} from '../../../../packages/games/tile-kingdom/src/index';
const board:PlacedTile[]=[
 {x:0,y:0,tileId:'start',rotation:0},
 {x:1,y:0,tileId:'straight',rotation:1},
 {x:2,y:0,tileId:'crossroads',rotation:1},
 {x:0,y:1,tileId:'abbey',rotation:0}
];
describe('Score review markers',()=>{
 it('ignores invalid refs, deduplicates exact component nodes, and resolves rotation',()=>{
  const [a,b]=scoreNodes(board,[{x:1,y:0,featureId:'r'},{x:1,y:0,featureId:'r'},{x:2,y:0,featureId:'r0'},{x:5,y:5,featureId:'r'},{x:0,y:0,featureId:'missing'}]);
  expect(a.anchor).toEqual([50,50]);expect(a.feature.kind).toBe('road');
  expect(b.anchor).toEqual([78,50]);expect(b.feature.id).toBe('r0');expect(b.color).toBe(scoreColors.road);
  expect(scoreNodes(board,[])).toEqual([]);
  expect(scoreNodes(board,[{x:9,y:9,featureId:'r'},{x:0,y:0,featureId:'missing'}])).toEqual([]);
 });
 it('follows the exact selected road, not other branches of a crossroads',()=>{
  const [through,branch]=scoreNodes(board,[{x:1,y:0,featureId:'r'},{x:2,y:0,featureId:'r0'}]);
  expect(through.paths).toHaveLength(2);expect(through.paths[0][0]).toEqual([100,50]);expect(through.paths[1].at(-1)).toEqual([0,50]);
  expect(branch.paths).toHaveLength(1);expect(branch.paths[0][0]).toEqual([100,50]);expect(branch.paths[0].at(-1)).toEqual([63.5,50]);
  expect(branch.paths[0].every(([x,y])=>x>=63.5&&Math.abs(y-50)<1e-8)).toBe(true);
 });
 it('does not pretend a road path exists on a field, city or abbey marker',()=>{
  const nodes=scoreNodes(board,[{x:0,y:0,featureId:'c'},{x:0,y:0,featureId:'f0'},{x:0,y:1,featureId:'m'}]);
  expect(nodes.map(n=>n.feature.kind)).toEqual(['city','field','monastery']);
  expect(nodes.every(n=>n.paths.length===0)).toBe(true);
 });
 it('distinguishes supporting tiles from feature nodes, without marking unrelated tiles',()=>{
  const nodes=scoreNodes(board,[{x:0,y:1,featureId:'m'}]);
  const context=scoreContextTiles(board,nodes,[{x:0,y:0},{x:0,y:0},{x:0,y:1},{x:8,y:8}]);
  expect(context.map(t=>[t.x,t.y])).toEqual([[0,0]]);
  expect(scoreContextTiles(board,nodes,[])).toEqual([]);
 });
});

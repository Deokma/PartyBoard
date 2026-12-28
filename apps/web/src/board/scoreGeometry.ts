import {TILE_DEFS,type PlacedTile} from '../../../../packages/games/tile-kingdom/src/index';
import {featureAnchor,rotatePoint} from './art';
import {roadCurves,roadPoint,hasTerminalVillage,type XY} from './roads';

export interface ScoreFeatureRef {x:number;y:number;featureId:string}
export interface ScoreTileRef {x:number;y:number}
type Feature=typeof TILE_DEFS[string]['features'][number];
export type ScoreNode={tile:PlacedTile;feature:Feature;anchor:XY;color:string;paths:XY[][]};
const key=({x,y}:ScoreTileRef)=>x+','+y;
export const scoreColors={road:'#ffce66',city:'#ffb07d',monastery:'#9ce3ff',field:'#c9f28c'} as const;
/** Select only actual feature anchors from the scored connected component. Each
 * reference retains its precise tile rotation and original scoring feature. */
export function scoreNodes(board:readonly PlacedTile[],refs?:readonly ScoreFeatureRef[]):ScoreNode[]{
 if(!refs?.length)return [];
 const tiles=new Map(board.map(t=>[key(t),t])),seen=new Set<string>(),out:ScoreNode[]=[];
 for(const ref of refs){
  const k=key(ref)+'/'+ref.featureId;if(seen.has(k))continue;seen.add(k);
  const tile=tiles.get(key(ref));if(!tile)continue;
  const features=TILE_DEFS[tile.tileId]?.features,feature=features?.find(f=>f.id===ref.featureId);if(!feature)continue;
  const anchor=rotatePoint(featureAnchor(feature),tile.rotation);
  const paths=feature.kind==='road'?roadCurves(feature,hasTerminalVillage(features!.filter(f=>f.kind==='road'))).map(c=>Array.from({length:25},(_,i)=>rotatePoint(roadPoint(c,i/24),tile.rotation))):[];
  out.push({tile,feature,anchor,color:scoreColors[feature.kind],paths});
 }
 return out;
}
/** Supporting tiles (e.g. the monastery's neighbors) are separate from the
 * scored feature itself. Ignore invalid, duplicate, or already-highlighted tiles. */
export function scoreContextTiles(board:readonly PlacedTile[],selected:readonly ScoreNode[],refs?:readonly ScoreTileRef[]):PlacedTile[]{
 if(!refs?.length)return [];
 const tiles=new Map(board.map(t=>[key(t),t])),seen=new Set(selected.map(n=>key(n.tile))),out:PlacedTile[]=[];
 for(const r of refs){const k=key(r),t=tiles.get(k);if(!t||seen.has(k))continue;seen.add(k);out.push(t)}
 return out;
}

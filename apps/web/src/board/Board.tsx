import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { TILE_DEFS, type PublicGame } from '../../../../packages/games/tile-kingdom/src/index';
import { featureAnchor, rotatePoint, tileCanvas, TILE_TEXTURE_SIZE } from './art';
import type {ScoreFeatureRef,ScoreTileRef} from './scoreGeometry';
import './board.css';

export type Position = {x:number;y:number};
export interface BoardProps {
  game: PublicGame | null;
  rotation?: number;
  selected?: Position|null;
  onSelect?: (x:number,y:number)=>void;
  onFeatureSelect?: (featureId:string)=>void;
  selectedFeature?: string|null;
  colors?: Record<string,string>;
  hints?: boolean;
  className?: string;
  view?: "2d" | "3d";
  scoreHighlight?: readonly ScoreFeatureRef[];
  scoreContext?: readonly ScoreTileRef[];
}
const FlatBoard=lazy(()=>import('./FlatBoard'));
const DesktopBoard=lazy(()=>import('./ThreeBoard'));
export function Board(props:BoardProps){
  const [fallback,setFallback]=useState(()=>matchMedia('(max-width: 740px)').matches||
    /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent));
  return <Suspense fallback={<section className="tk-board tk-board--3d"><div className="tk-board__render-loading"><span>◇</span><small>Tile Kingdom</small></div></section>}>
    {props.view==='3d'&&!fallback ? <DesktopBoard {...props} onFallback={()=>setFallback(true)}/> : <FlatBoard {...props}/>}
  </Suspense>;
}
export interface TilePreviewProps {
  tileId:string|null;
  rotation?:number;
  className?:string;
  features?:string[];
  selectedFeature?:string|null;
  onFeatureSelect?:(id:string)=>void;
}
const labels:Record<string,string>={city:'City / Город',road:'Road / Дорога',field:'Field / Поле',monastery:'Abbey / Монастырь'};
const icons:Record<string,string>={city:'▥',road:'↝',field:'❧',monastery:'✝'};
export function TilePreview({tileId,rotation=0,className,features,selectedFeature,onFeatureSelect}:TilePreviewProps) {
  const c=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=c.current?.getContext('2d');if(!ctx)return;
    ctx.clearRect(0,0,TILE_TEXTURE_SIZE,TILE_TEXTURE_SIZE);
    if(tileId)ctx.drawImage(tileCanvas(tileId),0,0,TILE_TEXTURE_SIZE,TILE_TEXTURE_SIZE);
  },[tileId]);
  return <div className={`tk-tile-preview ${className??''}`} aria-label={tileId?'Current tile / Текущая плитка':'No tile / Нет плитки'}>
    <canvas ref={c} width={TILE_TEXTURE_SIZE} height={TILE_TEXTURE_SIZE} style={{transform:`rotate(${rotation*90}deg)`}}/>
    {!tileId&&<span className="tk-tile-preview__empty">?</span>}
    {tileId&&features&&onFeatureSelect&&TILE_DEFS[tileId]?.features.filter(f=>features.includes(f.id)).map(f=>{
      const [left,top]=rotatePoint(featureAnchor(f),rotation);
      return <button key={f.id} type="button" aria-label={labels[f.kind]} aria-pressed={selectedFeature===f.id} title={labels[f.kind]} className={`tk-feature tk-feature--${f.kind}${selectedFeature===f.id?' is-selected':''}`} style={{left:`${left}%`,top:`${top}%`}} onClick={()=>onFeatureSelect(f.id)}>{icons[f.kind]}</button>;
    })}
  </div>;
}

import { useEffect, useRef, useState } from 'react';
import './ThreeBoard.css';
import { ThreeScene } from './ThreeScene';
import { loadMaterialImages } from './miniatures';
import type { BoardProps } from './Board';

export interface ThreeBoardProps extends BoardProps {onFallback:()=>void}
export default function ThreeBoard(props:ThreeBoardProps){
  const host=useRef<HTMLDivElement>(null),scene=useRef<ThreeScene|null>(null),latest=useRef(props);
  const [loading,setLoading]=useState(true);
  const [effects,setEffects]=useState(true);
  latest.current=props;
  useEffect(()=>{
    let cancelled=false;
    const fallback=()=>{ if(!cancelled)latest.current.onFallback(); };
    const init=async()=>{
      try{
        const maps=await loadMaterialImages();
        if(cancelled||!host.current)return;
        const s=new ThreeScene(host.current,maps);scene.current=s;
        s.renderer.domElement.addEventListener('webglcontextlost',fallback);
        s.sync(latest.current);setLoading(false);
      }catch(error){if(!cancelled){console.warn('3D tabletop unavailable; using 2D board',error);latest.current.onFallback();}}
    };
    void init();
    return()=>{cancelled=true;
      scene.current?.renderer.domElement.removeEventListener('webglcontextlost',fallback);
      scene.current?.dispose();scene.current=null;};
  },[]);
  useEffect(()=>scene.current?.sync(latest.current),[props.game,props.colors,props.scoreHighlight,props.scoreContext]);
  return <section className={`tk-board tk-board--3d ${props.className??''}`}>
    <div className="tk-board__surface tk-board__surface--3d" data-testid="game-board" ref={host}/>
    {loading&&<div className="tk-board__render-loading" aria-live="polite"><span>◇</span><small>Tile Kingdom</small></div>}
    <div className="tk-board__compass tk-board__compass--3d" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeDasharray="1 3"/><path d="M32 6L36 26L56 32L36 36L32 58L28 36L8 32L28 28Z" fill="none" stroke="currentColor" strokeWidth="1.2"/><path d="M32 10V32L28 28Z M54 32H32L36 28Z M32 55V32L36 36Z M10 32H32L28 36Z" fill="currentColor"/><circle cx="32" cy="32" r="3" fill="currentColor"/></svg></div>
    <div className="tk-board__controls tk-board__controls--3d" aria-label="Board camera">
      <button type="button" className="tk-effects" disabled={loading} aria-label="Effects / Эффекты" title="Effects / Эффекты" aria-pressed={effects} onClick={()=>{
        scene.current?.setEffects(!effects);setEffects(!effects);
      }}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><path d="M10 5 12 11 18 13 12 15 10 21 8 15 2 13 8 11Z M18 2V8M15 5H21"/>{!effects&&<path d="M2 2 22 22"/>}</svg></button>
      <button type="button" data-testid="board-orbit-left" onClick={()=>scene.current?.orbit(-Math.PI/4)} aria-label="Rotate left / Поворот влево" title="Q · Rotate left / Поворот влево" disabled={loading}>↶</button>
      <button type="button" data-testid="board-zoom-out" onClick={()=>scene.current?.zoom(.8)} aria-label="Zoom out / Уменьшить" title="−" disabled={loading}>−</button>
      <button type="button" data-testid="board-fit" onClick={()=>scene.current?.fit(true)} aria-label="Fit board / Показать всё" title="Home · Fit board / Показать всё" disabled={loading}>⌑</button>
      <button type="button" data-testid="board-zoom-in" onClick={()=>scene.current?.zoom(1.25)} aria-label="Zoom in / Увеличить" title="+" disabled={loading}>+</button>
      <button type="button" data-testid="board-orbit-right" onClick={()=>scene.current?.orbit(Math.PI/4)} aria-label="Rotate right / Поворот вправо" title="E · Rotate right / Поворот вправо" disabled={loading}>↷</button>
    </div>
  </section>;
}

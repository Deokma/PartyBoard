import {useEffect,useRef,useState} from 'react';
import {IslandBoard} from './IslandBoard';
import type {BoardState,IslandWorld} from './island3d/scene';
import './island3d/table.css';

type Props=Omit<BoardState,'motion'>&{ru:boolean;paused:boolean};

function desktop(){
  return matchMedia('(min-width:761px) and (pointer:fine)').matches&&
    !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)&&
    !(navigator.maxTouchPoints>1&&navigator.platform==='MacIntel');
}

/** Keep the existing vector map on screen until the first frame has been painted. */
export function IslandDisplay({game,colors,ru,paused}:Props){
  const [capable,setCapable]=useState(desktop);
  const [failed,setFailed]=useState(false),[flat,setFlat]=useState(false);
  const [rendered,setRendered]=useState(false);
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [effects,setEffects]=useState(true);
  const surface=useRef<HTMLCanvasElement>(null),tokens=useRef<HTMLDivElement>(null);
  const world=useRef<IslandWorld|null>(null);
  const enabled=capable&&!failed&&!flat;
  const ready=enabled&&rendered;
  const latest=useRef<BoardState>({game,colors,motion:false});
  latest.current={game,colors,motion:effects&&!paused&&!reduced};
  const tr=(r:string,en:string)=>ru?r:en;
  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const sync=()=>{setCapable(desktop());setReduced(preference.matches)};
    window.addEventListener('resize',sync);
    preference.addEventListener('change',sync);
    return ()=>{
      window.removeEventListener('resize',sync);
      preference.removeEventListener('change',sync);
    };
  },[]);
  useEffect(()=>{
    if(!enabled)return;
    const canvas=surface.current!,layer=tokens.current!;
    let cancelled=false,frame=0;
    const fallback=()=>{if(!cancelled)setFailed(true)};
    canvas.addEventListener('webglcontextlost',fallback);
    void import('./island3d/scene').then(({createIslandWorld})=>{
      if(cancelled)return;
      if(!canvas.getContext('webgl2',{antialias:navigator.hardwareConcurrency>4&&devicePixelRatio<=2,powerPreference:'low-power'})){
        fallback();return;
      }
      world.current=createIslandWorld(canvas,layer,latest.current);
      frame=requestAnimationFrame(()=>{if(!cancelled)setRendered(true)});
    }).catch(fallback);
    return ()=>{
      cancelled=true;
      canvas.removeEventListener('webglcontextlost',fallback);
      cancelAnimationFrame(frame);
      world.current?.dispose();
      world.current=null;
      setRendered(false);
    };
  },[enabled]);
  useEffect(()=>{world.current?.update(latest.current)});
  const hint=tr('Перетащите для поворота. При увеличении перетаскивайте карту.','Drag to orbit. Drag to pan when zoomed in.');
  const toggle=tr('Движение воды и мельниц','Water and windmill motion');
  return <div className="isle-stage" data-renderer={ready?'three':'svg'} data-testid={ready?'island-board':undefined}>
    {!ready&&<IslandBoard game={game} iso colors={colors} ru={ru}/>}
    {enabled&&<div className="isle-scene" data-loaded={ready} title={hint}>
      <canvas ref={surface} aria-label={tr('Остров в трёх измерениях','3D island')} role="img"/>
      <div className="isle-numbers" ref={tokens} aria-hidden="true"/>
    </div>}
    {capable&&!failed&&(flat||ready)&&<div className="isle-views">
      <button type="button" data-testid="isle-view" onClick={()=>setFlat(!flat)}
        aria-label={flat?tr('Объёмная карта','3D board'):tr('Плоская карта','2D board')}>{flat?'3D':'2D'}</button>
      {ready&&!reduced&&<button type="button" data-testid="isle-effects" aria-pressed={effects}
        title={toggle} aria-label={toggle} onClick={()=>setEffects(!effects)}>
        <svg viewBox="0 0 24 24"><path d="M2 9q2 2 5 0t5 0 5 0 5 0M2 15q2 2 5 0t5 0 5 0 5 0"/>{!effects&&<path d="m3 3 18 18"/>}</svg>
      </button>}
    </div>}
    {ready&&<div className="isle-camera" role="group" aria-label={tr('Камера','Camera')}>
      <button type="button" aria-label={tr('Повернуть влево','Rotate left')} onClick={()=>world.current?.turn(-1)}><svg viewBox="0 0 24 24"><path d="M4 5v6h6M4 11a8 8 0 1 1 5 9"/></svg></button>
      <button type="button" aria-label={tr('Отдалить','Zoom out')} onClick={()=>world.current?.magnify(-1)}><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button>
      <button type="button" aria-label={tr('Весь остров','Fit island')} data-testid="isle-fit" onClick={()=>world.current?.reset()}><svg viewBox="0 0 24 24"><path d="M4 8V4h4m8 0h4v4M4 16v4h4m8 0h4v-4M9 12l3-3 3 3-3 3z"/></svg></button>
      <button type="button" aria-label={tr('Приблизить','Zoom in')} data-testid="isle-plus" onClick={()=>world.current?.magnify(1)}><svg viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></svg></button>
      <button type="button" data-testid="isle-right" aria-label={tr('Повернуть вправо','Rotate right')} onClick={()=>world.current?.turn(1)}><svg viewBox="0 0 24 24"><path d="M20 5v6h-6m6 0a8 8 0 1 0-5 9"/></svg></button>
    </div>}
  </div>;
}

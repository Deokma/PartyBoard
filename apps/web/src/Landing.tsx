import { lazy, Suspense, useEffect, useState, useCallback } from 'react';
import { Landscape } from './screens';
import type { Copy } from './i18n';

const Valley = lazy(() => import('./Valley').catch(() => ({ default: () => <></> })));

const paths = {
  monitor:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm8 14v4m-5 0h10',
  phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2Zm4 16h2',
  right:'m9 6 6 6-6 6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  players:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 21v-2a7 5 0 0 1 14 0v2m1-17q6 4 0 8m2 3q4 1 3 6',
  sound:'M3 9h4l6-5v16l-6-5H3Zm14 0q3 3 0 6m3-9q5 6 0 12',
  muted:'M3 9h4l6-5v16l-6-5H3Zm14 1 5 5m0-5-5 5',
  down:'m6 9 6 6 6-6',
  book:'M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1ZM12 6v15'
};
export function Icon({name}:{name:keyof typeof paths}){
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true"><path d={paths[name]}/></svg>;
}

function Scenery(){
  const [live,setLive]=useState(false);
  const [ready,setReady]=useState(false);
  const show=useCallback(()=>setReady(true),[]);
  useEffect(()=>{
    const desktop=matchMedia('(min-width: 861px) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const sync=()=>{
      if(!desktop.matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints>1 && navigator.platform==='MacIntel'){
        setLive(false);
        setReady(false);
        return;
      }
      setLive(true);
    };
    sync();
    desktop.addEventListener('change',sync);
    return ()=>desktop.removeEventListener('change',sync);
  },[]);
  return <div className={'scenery'+(ready?' live':'')} aria-hidden="true">
    <Landscape/>
    {live && <Suspense fallback={null}><Valley onReady={show}/></Suspense>}
  </div>;
}

export function Landing({t,go}:{t:Copy;go:(path:string)=>void}){
  return <main className="landing">
    <Scenery/>
    <section className="hero">
      <div className="hero-content">
        <div className="crown" aria-hidden="true"><svg viewBox="0 0 60 40"><path d="M10 28 4 8l15 10L30 2l11 16L56 8l-6 20zm1 4h38v5H11z"/></svg></div>
        <h1 aria-label={t.tileName}>Tile<br/>Kingdom</h1>
        <div className="facts"><Icon name="players"/>{t.playerCount}<i/><Icon name="clock"/>{t.length}</div>
        <div className="hero-actions">
          <button className="primary" data-testid="create-room" onClick={()=>go('/host')}><Icon name="monitor"/><span>{t.host}<small>{t.hostNote}</small></span><Icon name="right"/></button>
          <button className="secondary" data-testid="join-room" onClick={()=>go('/join')}><Icon name="phone"/><span>{t.join}<small>{t.joinNote}</small></span><Icon name="right"/></button>
        </div>
      </div>
      <button className="learn" onClick={()=>document.getElementById('guide')?.scrollIntoView()}>{t.showRules}<Icon name="down"/></button>
    </section>
    <section id="guide"><div>
      <span className="eyebrow"><Icon name="book"/>{t.showRules}</span>
      <h2>{t.tagline}</h2><p>{t.intro}</p>
      <h3>{t.tileName}</h3><p>{t.rules}</p>
      <button className="primary" onClick={()=>go('/host')}>{t.host}</button>
    </div></section>
  </main>;
}

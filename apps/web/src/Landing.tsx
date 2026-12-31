import {Practice} from './learn/Practice';
import { lazy, Suspense, useEffect, useState, useCallback } from 'react';
import landscape from './art/valley.webp';
import {copy,type Copy} from './i18n';
import {HomeGuides} from './GameRules';
import {games,gameLength,gamePath,themeFor,type Game} from './catalog';
import {GameIcon} from './GameIcon';

const Valley = lazy(() => import('./Valley').catch(() => ({ default: () => <></> })));

const paths = {
  fullscreen:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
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

// Show the complete picture over the local drawing. Progressive WebP decodes
// otherwise expose half a landscape on a slow first visit.
function Painting({src,background=false}:{src:string;background?:boolean}){
  const [loaded,setLoaded]=useState('');
  return <img src={src} alt="" draggable={false} decoding="async"
    className={background?'painting landscape':'painting'} data-ready={loaded===src}
    onLoad={()=>setLoaded(src)} onError={()=>setLoaded('')}/>;
}

function Scenery(){
  const [live,setLive]=useState(false);
  const [ready,setReady]=useState(false);
  const show=useCallback(()=>setReady(true),[]);
  const fallback=useCallback(()=>{setReady(false);setLive(false)},[]);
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
    <Painting src={landscape} background/>
    {live && <Suspense fallback={null}><Valley onReady={show} onFallback={fallback}/></Suspense>}
  </div>;
}

function Invitation({t,go}:MenuProps){
  const ru=t===copy.ru;
  return <button className="home-join" data-testid="join-room" onClick={()=>go('/join')}>
    <svg aria-hidden="true" className="invitation-art" viewBox="0 0 124 86" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M56 18 23 23 8 40l15 33 60 3 28-23-1-26-35-9" fill="#ffffff15"/>
      <g transform="rotate(10 63 42)" stroke="#542520" strokeWidth="2.4">
        <rect x="41" y="6" width="43" height="73" rx="8" fill="#853321"/>
        <rect x="38" y="3" width="43" height="73" rx="8" fill="#fff5d6"/>
        <rect x="43" y="13" width="33" height="50" rx="4" fill="#ffe1a0" strokeWidth="1.5"/>
        <path d="M55 8h9m-6 61h5"/>
        <path d="M48 24h9v9h-9zm14 0h9v9h-9zM48 38h9v9h-9zm14 1h3v3h5v5h-3v-2h-5z" fill="#6a372a" strokeWidth=".8"/>
        <path d="M51 27h3v3h-3zm14 0h3v3h-3zM51 41h3v3h-3z" fill="#ffefdf" stroke="none"/>
      </g>
      <path fill="#ffe196" d="m22 13 3 9 8 2-8 3-3 9-3-9-8-3 8-2zm76 30 3 11 10 3-10 3-3 11-3-11-10-3 10-3zM98 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>
      <path d="M23 51 9 54m16 6-7 6m72-39 14-1m-15 9 10 4" stroke="#ffe6aa" strokeWidth="3"/>
    </svg>
    <span><strong>{t.join}</strong><small>{ru?'По коду комнаты':'With a room code'} <Icon name="right"/></small></span>
  </button>
}

type MenuProps={t:Copy;go:(path:string)=>void};
export function Landing({t,go}:MenuProps){
  const ru=t===copy.ru,lang=ru?0:1;
  return <main className="landing">
    <Scenery/>
    <section className="hero">
      <div className="home-catalog">
        <div className="home-intro">
          <h1>{t.choose}</h1>
          <p><Icon name="players"/>{t.playerCount}<i/>{ru?'Общий экран и телефоны':'One shared screen and your phones'}</p>
        </div>
        <div className="home-game-list" data-testid="home-game-list">
          {games.map(game=><button key={game.id} className="home-game" style={themeFor(game)}
            data-testid={'home-'+game.id}
            onClick={()=>go(gamePath(game))}>
            <GameIcon id={game.id}/>
            <Painting src={game.thumb}/>
            <span className="shelf-copy">
              <strong>{game.name}</strong>
              <span className="shelf-meta"><span>{game.genre[lang]}</span><span><Icon name="clock"/>{gameLength(game,ru)}</span></span>
            </span>
          </button>)}
          <Invitation t={t} go={go}/>
        </div>
        <div className="catalog-actions">
          <button className="catalog-create" data-testid="create-room" onClick={()=>go(gamePath(games[0]))}>
            <Icon name="monitor"/>{t.create}
          </button>
          <button className="learn" onClick={()=>document.getElementById('guide')?.scrollIntoView()}>
            <Icon name="book"/>{t.showRules}<Icon name="down"/>
          </button>
        </div>
        <a className="party-teaser" href={import.meta.env.BASE_URL+'party/'}>
          <span className="party-teaser-mark" aria-hidden="true">✦</span>
          <strong>PartyBoard Party</strong>
          <span className="party-teaser-soon">{ru?'Скоро':'Coming soon'}</span>
          <Icon name="right"/>
        </a>
      </div>
    </section>
    <section id="guide" aria-labelledby="guide-title"><div>
      <div className="guide-intro">
        <h2 id="guide-title">{ru?'Как начать партию':'Getting started'}</h2>
        <p>{ru?'Выберите игру на общем экране и создайте комнату. Каждый игрок сканирует QR-код или вводит код комнаты на своём телефоне. Когда все соберутся, ведущий запускает партию.':'Choose a game and create a room on the shared display. Each player scans the QR code or enters the room code on their phone. Once everyone is in, the host starts the game.'}</p>
      </div>
      <HomeGuides t={t} go={go}/>
      <button className="back-to-shelf" onClick={()=>window.scrollTo({top:0})}>{t.choose}<Icon name="down"/></button>
    </div></section>
  </main>;
}

export function GamePicker({t,go,game,working,make}:MenuProps & {game:Game;working:boolean;make:()=>void}){
  const lang=t===copy.ru?0:1;
  return <main className="host-choice">
    <div className="picker-nav">
      <button className="text-button" onClick={()=>go('/')}><Icon name="right"/>{t.back}</button>
    </div>
    <section className="game-feature">
      <div className="feature-painting" key={game.id}>
        <GameIcon id={game.id}/>
        <Painting src={game.thumb}/>
        <Painting src={game.cover}/>
      </div>
      <div className="feature-details">
        <div key={game.id} className="feature-description" aria-live="polite">
          <span className="eyebrow"><GameIcon id={game.id}/>{game.genre[lang]}</span>
          <h1>{game.name}</h1>
          <div className="feature-facts"><span><Icon name="players"/>{t.playerCount}</span><span><Icon name="clock"/>{gameLength(game,!lang)}</span></div>
          <p>{game.pitch[lang]}</p>
        </div>
        <Practice id={game.id} ru={lang===0}/><button className="primary big" data-testid="host-create-submit" onClick={make} disabled={working}><Icon name="monitor"/>{working?t.joining:t.create}</button>
      </div>
    </section>
    <nav className="game-options" aria-label={t.choose}>
      {games.map(item=><button key={item.id} style={themeFor(item)}
        data-testid={'choose-'+item.id} aria-pressed={game===item} aria-label={item.name} title={item.name}
        onClick={()=>go(gamePath(item))} disabled={working}>
        <span className="picker-cover"><GameIcon id={item.id}/><Painting src={item.thumb}/></span>
        <span className="picker-name">{item.name}</span>
      </button>)}
    </nav>
  </main>;
}

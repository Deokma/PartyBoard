import {useEffect,useState} from 'react';
import {Board,TilePreview} from './board';
import {Crest,PlayerToken,hex} from './screens';
import type {RoomState,Session,RoomAction} from './network';
import {copy,type Copy} from './i18n';
import {TILE_DEFS} from '../../../packages/games/tile-kingdom/src/index';
import './controller.css';
const controllerCopy={
 ru:{stepsLabel:'Этапы хода',place:'Плитка',claim:'Фигурка',finish:'Конец',step:'ШАГ',showMap:'Открыть карту',larger:'Увеличить',smaller:'Свернуть',left:'Влево',right:'Вправо',rotateLeft:'Повернуть влево',rotateRight:'Повернуть вправо',positionSelected:'Место выбрано',tapMap:'Коснитесь свободной клетки на карте',position:'Место',ready:'Всё готово!',road:'Дорога',city:'Город',field:'Поле',monastery:'Монастырь'},
 en:{stepsLabel:'Turn progress',place:'Tile',claim:'Meeple',finish:'Done',step:'STEP',showMap:'Open map',larger:'Expand',smaller:'Collapse',left:'Left',right:'Right',rotateLeft:'Rotate left',rotateRight:'Rotate right',positionSelected:'Position selected',tapMap:'Tap a free space on the map',position:'Space',ready:'All set!',road:'Road',city:'City',field:'Field',monastery:'Monastery'}
};
const icons={road:'↝',city:'▥',field:'❧',monastery:'✝'} as const;

function Countdown({deadline,paused,t}:{deadline:number|null;paused:boolean;t:Copy}){const [now,setNow]=useState(Date.now());useEffect(()=>{if(!deadline||paused)return;setNow(Date.now());const id=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(id)},[deadline,paused]);if(!deadline)return null;const seconds=Math.max(0,Math.ceil((deadline-now)/1000));return <span className={'countdown '+(seconds<10?'urgent':'')} aria-label={t.turnTime}>{paused?'Ⅱ':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}</span>}
export function Match({t,state,session,available,send,exit}:{t:Copy;state:RoomState;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void}){
 const game=state.game!,host=session.role==='host';const current=state.players.find(p=>p.id===game.currentPlayer);
 const turn=!host&&game.currentPlayer===session.id&&state.status==='IN_GAME';
 const pg=game.players.find(p=>p.id===session.id);
 const [rotation,setRotation]=useState(0),[selected,setSelected]=useState<{x:number,y:number}|null>(null),[feature,setFeature]=useState<string|null>(null);
 const [mapExpanded,setMapExpanded]=useState(false);
 const ui=controllerCopy[t===copy.ru?'ru':'en'];
 const self=state.players.find(p=>p.id===session.id);
 const lastTile=game.board.find(p=>p.x===game.lastPlaced?.x&&p.y===game.lastPlaced?.y);
 const features=(lastTile?TILE_DEFS[lastTile.tileId]?.features:[])?.filter(f=>game.meepleOptions.includes(f.id))||[];
 const interactive=available&&!state.paused;
 const step=game.phase==='tile'?0:game.phase==='meeple'?1:2;
 const showMap=turn&&game.phase==='tile'||mapExpanded;
 const colors=Object.fromEntries(state.players.map(p=>[p.id,hex(p.color)]));
 const legal=game.legalPlacements.filter(p=>p.rotation===rotation);
 const canPlace=selected&&legal.some(p=>p.x===selected.x&&p.y===selected.y);
 useEffect(()=>{setRotation(0);setSelected(null);setFeature(null);setMapExpanded(false)},[game.currentPlayer,game.currentTile,game.phase]);
 useEffect(()=>{if(feature&&!game.meepleOptions.includes(feature))setFeature(null)},[game.meepleOptions,feature]);
 const rotate=(r:number)=>{setRotation((rotation+r+4)%4);setSelected(null)};
 const reset=()=>{if(confirm(t.resetConfirm))send({type:'RESET'})};
 const leave=()=>{if(confirm(t.leaveConfirm)){send({type:'LEAVE'});exit()}};
 const finished=state.status==='FINISHED'||game.phase==='finished';
 const ranked=[...game.players].sort((a,b)=>b.score-a.score);
 const winner=ranked.filter(p=>p.score===ranked[0]?.score).map(p=>state.players.find(q=>q.id===p.id)?.nickname||'').join(' · ');
 return <main className={'match '+(host?'host-match':'mobile-match')}>
 <div className="match-heading"><div><span className="eyebrow">Tile Kingdom · {state.code}</span><h1 data-testid="game-status">{finished?t.finished:state.paused?t.paused:turn?t.yourTurn:t.turn+': '+(current?.nickname||'—')}</h1><span className="current-player" data-testid="current-player">{current?.nickname||'—'}</span></div><div className="match-meta"><div className="tile-stack"><span>{game.remaining}</span><small>{t.deck}</small></div><Countdown deadline={state.deadline} paused={state.paused} t={t}/>{host&&<><button className="secondary" onClick={()=>send({type:state.paused?'RESUME':'PAUSE'})}>{state.paused?t.resume:t.pause}</button><button className="text-button" data-testid="room-reset" onClick={reset}>{t.reset}</button></>}{!host&&<button className="text-button" onClick={leave} aria-label={t.leave}>×</button>}</div></div>
 {host?<div className="host-game-grid"><div className="board-frame"><Board game={game} colors={colors} hints={false}/>{state.paused&&<div className="pause-overlay">{t.paused}</div>}</div><aside className="scoreboard parchment"><h2>{t.players}</h2>{game.players.map(p=>{const pp=state.players.find(q=>q.id===p.id);return <div className={'score-player '+(p.id===game.currentPlayer?'active':'')} key={p.id}>{pp&&<PlayerToken p={pp}/>}<div><strong>{pp?.nickname||p.id}</strong><small>{p.meeples} {t.meeples.toLowerCase()}</small></div><b key={p.score} data-score={p.score}>{p.score}</b></div>})}<div className="tile-draw"><span className="eyebrow">{t.tile}</span><TilePreview tileId={game.currentTile}/></div><p>{t.rules}</p></aside></div>:<>
 <div className="controller-stats parchment">
  <div className="controller-identity">{self&&<PlayerToken p={self}/>}<div><small>{t.you}</small><strong>{self?.nickname||'—'}</strong></div></div>
  {pg&&<><div className="controller-stat"><small>{t.score}</small><strong data-testid="personal-score">{pg.score}</strong></div><div className="controller-stat"><small>{t.meeples}</small><strong>{pg.meeples}<span>/7</span></strong></div></>}
 </div>
 {!finished&&<div className="controller-progress" aria-label={ui.stepsLabel}>
   {[ui.place,ui.claim,ui.finish].map((label,i)=><div key={label} className={(i===step&&turn?'active ':i<step&&turn?'done ':'')+'controller-step'}><span>{i<step&&turn?'✓':i+1}</span><b>{label}</b></div>)}
 </div>}
 {!finished&&<section className={'controller-map '+(mapExpanded?'expanded':'')}>
  <div className="controller-map-bar"><span>{t.board}</span><button type="button" className="controller-map-toggle" onClick={()=>setMapExpanded(v=>!v)} aria-expanded={mapExpanded}>{mapExpanded?ui.smaller:showMap?ui.larger:ui.showMap}<span aria-hidden="true">{mapExpanded?'−':'+'}</span></button></div>
  {showMap&&<div className="board-frame mobile-board"><Board game={game} rotation={game.phase==='meeple'?lastTile?.rotation||0:rotation} selected={selected} onSelect={turn&&game.phase==='tile'&&available&&!state.paused?(x,y)=>setSelected({x,y}):undefined} onFeatureSelect={turn&&game.phase==='meeple'&&available&&!state.paused?setFeature:undefined} selectedFeature={feature} colors={colors} hints={turn&&game.phase==='tile'&&state.settings.assistance}/>{state.paused&&<div className="pause-overlay">{t.paused}</div>}</div>}
 </section>}
 {turn&&!finished&&<section className="turn-panel parchment">
 {game.phase==='tile'&&<>
  <div className="controller-instruction"><span className="eyebrow">{ui.step} 1 / 3</span><h2>{t.selectCell}</h2></div>
  <div className="tile-controls"><button data-testid="rotate-ccw" className="rotate-button" disabled={!interactive} onClick={()=>rotate(-1)} aria-label={ui.rotateLeft}>↶<small>{ui.left}</small></button><TilePreview tileId={game.currentTile} rotation={rotation}/><button data-testid="rotate-cw" className="rotate-button" disabled={!interactive} onClick={()=>rotate(1)} aria-label={ui.rotateRight}>↷<small>{ui.right}</small></button></div>
  <p className="controller-tip" role="status">{selected?ui.positionSelected:legal.length?ui.tapMap:t.noMoves}</p>
  {state.settings.assistance&&legal.length>0&&<details className="placement-list"><summary>{t.placementHint} <span>{legal.length}</span></summary><div>{legal.map((p,i)=><button type="button" className={selected?.x===p.x&&selected.y===p.y?'selected':''} data-testid={'placement-'+p.x+'-'+p.y} key={p.x+','+p.y} disabled={!interactive} onClick={()=>setSelected({x:p.x,y:p.y})} aria-pressed={selected?.x===p.x&&selected.y===p.y}>{ui.position} {i+1}</button>)}</div></details>}
  <div className="controller-actions"><button data-testid="confirm-tile" className="primary big" disabled={!interactive||!canPlace} onClick={()=>selected&&send({type:'PLACE_TILE',...selected,rotation})}>{t.confirmTile} <span aria-hidden="true">→</span></button></div>
 </>}
 {game.phase==='meeple'&&<>
  <div className="controller-instruction"><span className="eyebrow">{ui.step} 2 / 3</span><h2>{t.selectFeature}</h2></div>
  <TilePreview className="controller-feature-tile" tileId={lastTile?.tileId||game.currentTile} rotation={lastTile?.rotation||0} features={game.meepleOptions} selectedFeature={feature} onFeatureSelect={interactive?setFeature:undefined}/>
  <div className="feature-list">{features.map((f,i)=> <button key={f.id} className={feature===f.id?'selected':''} onClick={()=>setFeature(f.id)} disabled={!interactive} aria-pressed={feature===f.id}><span className={'controller-feature-icon '+f.kind} aria-hidden="true">{icons[f.kind]}</span>{ui[f.kind]}{features.filter(other=>other.kind===f.kind).length>1?' '+(features.slice(0,i).filter(other=>other.kind===f.kind).length+1):''}</button>)}</div>
  <div className="controller-actions"><button className="primary big" data-testid="confirm-meeple" disabled={!interactive||!feature} onClick={()=>feature&&send({type:'PLACE_MEEPLE',featureId:feature})}>{t.confirmMeeple}</button><button className="secondary big" data-testid="skip-meeple" disabled={!interactive} onClick={()=>send({type:'SKIP_MEEPLE'})}>{t.skipMeeple}</button></div>
 </>}
 {game.phase==='end'&&<><div className="controller-finish-mark" aria-hidden="true">✓</div><div className="controller-instruction"><span className="eyebrow">{ui.step} 3 / 3</span><h2>{ui.ready}</h2></div><div className="controller-actions"><button className="primary big" data-testid="end-turn" disabled={!interactive} onClick={()=>send({type:'END_TURN'})}>{t.endTurn} <span aria-hidden="true">→</span></button></div></>}
 </section>}
 {!turn&&!finished&&<section className="waiting-turn parchment"><span className="controller-wait-icon" aria-hidden="true">{state.paused?'Ⅱ':'◷'}</span><h2>{state.paused?t.paused:t.otherTurn}</h2><p>{current?.nickname}</p>{current&&<PlayerToken p={current}/>}</section>}
 </>}
 {finished&&<div className="results-overlay"><section className="parchment results"><Crest/><span className="eyebrow">{t.results}</span><h1>{t.winner}: {winner}</h1>{ranked.map((p,i)=>{const pp=state.players.find(q=>q.id===p.id);return <div key={p.id} className="score-player"><span>{i+1}</span>{pp&&<PlayerToken p={pp}/>}<strong>{pp?.nickname}</strong><b>{p.score}</b></div>})}{host?<button className="primary big" data-testid="room-reset" onClick={reset}>{t.newGame}</button>:<button className="secondary big" onClick={leave}>{t.leave}</button>}</section></div>}
 </main>
}

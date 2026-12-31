import {useEffect,useState,useRef} from 'react';
import {Board,TilePreview} from './board';
import {Crest,PlayerToken,hex} from './screens';
import type {RoomState,Session,RoomAction} from './network';
import {useCountdown} from './serverClock';
import {copy,type Copy} from './i18n';
import {TILE_DEFS,type PieceKind} from '../../../packages/games/tile-kingdom/src/index';
import './controller.css';
import {tileInteractionKey} from './tileInteraction';
import {ScoreReview,reviewLabels} from './ScoreReview';
import {GoodsRow,LiveGoods,GoodsBreakdown,goodsIcons} from './TileGoods';
import {tilePieceChoices,pieceLabels,pieceDescriptions,pieceReasonLabels,placePieceLabels} from './tileDlc';
const controllerCopy={
 ru:{stepsLabel:'Этапы хода',place:'Плитка',claim:'Фигурка',showMap:'Открыть карту',smaller:'Свернуть',left:'Влево',right:'Вправо',rotateLeft:'Повернуть влево',rotateRight:'Повернуть вправо',positionSelected:'Место выбрано',tapMap:'Выберите клетку на карте или её номер',tapMapOnly:'Коснитесь свободной клетки на карте',position:'Место',prevSpot:'Предыдущее место',nextSpot:'Следующее место',finishing:'Завершаем ход…',road:'Дорога',city:'Город',field:'Поле',monastery:'Монастырь'},
 en:{stepsLabel:'Turn progress',place:'Tile',claim:'Meeple',showMap:'Open map',smaller:'Collapse',left:'Left',right:'Right',rotateLeft:'Rotate left',rotateRight:'Rotate right',positionSelected:'Position selected',tapMap:'Tap a space or choose its number',tapMapOnly:'Tap a free space on the map',position:'Space',prevSpot:'Previous space',nextSpot:'Next space',finishing:'Finishing turn…',road:'Road',city:'City',field:'Field',monastery:'Monastery'}
};
const icons={road:'↝',city:'▥',field:'❧',monastery:'✝'} as const;

const pieceIcons:Record<PieceKind,string>={normal:'●',large:'♟',builder:'⚒',pig:'🐷'};
function TileBonus({id,ru}:{id:string|null|undefined;ru:boolean}){
 const tile=id?TILE_DEFS[id]:undefined;if(!tile)return null;
 const notices=tile.features.flatMap(f=>[
   ...(f.inn?[ru?'Трактир: завершённая дорога ×2, незавершённая 0':'Inn: complete road ×2, incomplete 0']:[]),
   ...(f.cathedral?[ru?'Собор: завершённый город ×3, незавершённый 0':'Cathedral: complete city ×3, incomplete 0']:[]),
   ...(f.goods??[]).map(g=>goodsIcons[g]+' '+(ru?'Закройте город, получите товар':'Complete the city to collect goods')),
 ]);
 return notices.length?<div className="tk-bonus-help">{notices.map((n,i)=><span key={i}>{n}</span>)}</div>:null;
}
function RotateIcon({clockwise=false}:{clockwise?:boolean}){
 return <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
  <path transform={clockwise?'translate(24 0) scale(-1 1)':undefined} d="M3 4v6h6M3 10a9 9 0 1 1 1 7"/>
 </svg>;
}

function Countdown({deadline,paused,t}:{deadline:number|null;paused:boolean;t:Copy}){const seconds=useCountdown(deadline,paused,250);if(!deadline)return null;return <span className={'countdown '+(seconds<10?'urgent':'')} aria-label={t.turnTime}>{paused?'Ⅱ':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}</span>}
export function Match({t,state,session,available,send,exit}:{t:Copy;state:RoomState;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void}){
 const game=state.game!,host=session.role==='host';const current=state.players.find(p=>p.id===game.currentPlayer);
 const turn=!host&&game.currentPlayer===session.id&&state.status==='IN_GAME';
 const pg=game.players.find(p=>p.id===session.id);
 const [rotation,setRotation]=useState(0),[selected,setSelected]=useState<{x:number,y:number}|null>(null),[feature,setFeature]=useState<string|null>(null);
 const [mapExpanded,setMapExpanded]=useState(false);
 const [chosenPiece,setChosenPiece]=useState<PieceKind>("normal");
 const [reviewing,setReviewing]=useState(false),[selectedAward,setSelectedAward]=useState<number|null>(null);
 const ui=controllerCopy[t===copy.ru?'ru':'en'];
 const self=state.players.find(p=>p.id===session.id);
 const lastTile=game.board.find(p=>p.x===game.lastPlaced?.x&&p.y===game.lastPlaced?.y);
 const previewTile=game.phase==='meeple'||game.phase==='end'?lastTile:undefined;
 const ru=t===copy.ru;
 const pieceChoices=game.pieceOptions??{normal:game.meepleOptions};
 const allPieces=tilePieceChoices(game,pg,!!state.settings.simplified);
 const allowedPieces=allPieces.filter(k=>k.available).map(k=>k.piece);
 const language=ru?'ru':'en';
 const name=(id:string)=>state.players.find(p=>p.id===id)?.nickname??id;
 const piece=allowedPieces.includes(chosenPiece)?chosenPiece:allowedPieces[0]??'normal';
 const validFeatures=pieceChoices[piece]??[];
 const featureGame=game.phase==='meeple'?{...game,meepleOptions:validFeatures}:game;
 const features=(lastTile?TILE_DEFS[lastTile.tileId]?.features:[])?.filter(f=>validFeatures.includes(f.id))||[];
 const interactive=available&&!state.paused;
 const step=game.phase==='tile'?0:1;
 const mapVisibleByDefault=turn&&game.phase==='tile';
 const showMap=mapVisibleByDefault||mapExpanded;
 const colors=Object.fromEntries(state.players.map(p=>[p.id,hex(p.color)]));
 const legal=game.legalPlacements.filter(p=>p.rotation===rotation);
 const selectedSpotRef=useRef<HTMLButtonElement>(null);
 // Only a legacy server/persisted game can still report "end". Finish it once
 // per revision, respecting the socket's pending action and turn ownership.
 const legacyEndRevision=useRef<number|null>(null);
 useEffect(()=>{
  if(turn&&interactive&&game.phase==='end'&&legacyEndRevision.current!==state.revision&&send({type:'END_TURN'})){
   legacyEndRevision.current=state.revision;
  }
 },[turn,interactive,game.phase,state.revision,send]);
 const selectedIndex=legal.findIndex(p=>p.x===selected?.x&&p.y===selected?.y);
 const canPlace=selectedIndex>=0;
 useEffect(()=>{const el=selectedSpotRef.current,parent=el?.parentElement;if(!el||!parent)return;const chip=el.getBoundingClientRect(),row=parent.getBoundingClientRect();if(chip.left<row.left)parent.scrollLeft+=chip.left-row.left;else if(chip.right>row.right)parent.scrollLeft+=chip.right-row.right},[selectedIndex,rotation]);
 const chooseSpot=(delta:number)=>{if(!legal.length)return;const next=selectedIndex<0?(delta>0?0:legal.length-1):(selectedIndex+delta+legal.length)%legal.length;setSelected({x:legal[next].x,y:legal[next].y})};
 useEffect(()=>{setRotation(0);setSelected(null);setFeature(null);setChosenPiece("normal");setMapExpanded(false)},[tileInteractionKey(game)]);
 useEffect(()=>{if(feature&&!validFeatures.includes(feature))setFeature(null)},[validFeatures,feature]);
 const rotate=(r:number)=>{const next=(rotation+r+4)%4;setRotation(next);if(selected&&!game.legalPlacements.some(p=>p.rotation===next&&p.x===selected.x&&p.y===selected.y))setSelected(null)};
 const reset=()=>{if(confirm(t.resetConfirm))send({type:'RESET'})};
 const finished=state.status==='FINISHED'||game.phase==='finished';
 useEffect(()=>{if(!finished){setReviewing(false);setSelectedAward(null)}},[finished]);
 const review=reviewLabels(t),award=game.scoreLedger?.find(a=>a.sequence===selectedAward);
 const ranked=[...game.players].sort((a,b)=>b.score-a.score);
 const winner=ranked.filter(p=>p.score===ranked[0]?.score).map(p=>state.players.find(q=>q.id===p.id)?.nickname||'').join(' · ');
 return <main className={'match '+(host?'host-match':'mobile-match')+(reviewing&&finished?' reviewing':'')}>
 <div className="match-heading"><div><span className="eyebrow">Tile Kingdom · {state.code}</span><h1 data-testid="game-status">{finished?t.finished:state.paused?t.paused:turn?t.yourTurn:t.turn+': '+(current?.nickname||'—')}</h1>{game.extraTurn&&!finished&&<span className="tk-extra-turn" role="status">{ru?"⚒ Бонусный ход строителя":"⚒ Builder bonus turn"}</span>}<span className="current-player" data-testid="current-player">{current?.nickname||'—'}</span></div><div className="match-meta"><div className="tile-stack"><span>{game.remaining}</span><small>{t.deck}</small></div><Countdown deadline={state.deadline} paused={state.paused} t={t}/>{finished&&reviewing&&<button type="button" className="secondary review-results-btn" data-testid="review-results" onClick={()=>{setReviewing(false);setSelectedAward(null)}}>{review.back}</button>}{host&&<>{!finished&&<button className="secondary" onClick={()=>send({type:state.paused?'RESUME':'PAUSE'})}>{state.paused?t.resume:t.pause}</button>}<button className="text-button" data-testid="room-reset" onClick={reset}>{t.reset}</button></>}{!host&&<button className="text-button" onClick={exit} aria-label={t.leave}>×</button>}</div></div>
 {host?<div className="host-game-grid"><div className="board-frame"><Board game={game} colors={colors} hints={false} view="3d" scoreHighlight={finished&&reviewing?award?.nodes:undefined} scoreContext={finished&&reviewing?award?.contextTiles:undefined}/>{state.paused&&<div className="pause-overlay">{t.paused}</div>}</div>{finished&&reviewing?<ScoreReview t={t} game={game} players={state.players} selected={selectedAward} onSelect={setSelectedAward}/>:<aside className="scoreboard parchment"><h2>{t.players}</h2>{game.players.map(p=>{const pp=state.players.find(q=>q.id===p.id);return <div className={'score-player '+(p.id===game.currentPlayer?'active':'')} key={p.id}>{pp&&<PlayerToken p={pp}/>}<div><strong>{pp?.nickname||p.id}</strong><small>{t.meeples} · {p.meeples}/7 {p.large?" · ♟":""}{p.builder?" · ⚒":""}{p.pig&&!state.settings.simplified?" · 🐷":""}</small><GoodsRow player={p} ru={ru}/></div><b key={p.score} data-score={p.score}>{p.score}</b></div>})}<div className="tile-draw"><span className="eyebrow">{previewTile?t.newTile:t.tile}</span><TilePreview tileId={previewTile?.tileId??game.currentTile} rotation={previewTile?.rotation??0}/><TileBonus id={previewTile?.tileId??game.currentTile} ru={ru}/></div><p>{t.rules}</p></aside>}</div>:<>
 <div className="controller-stats parchment">
  <div className="controller-identity">{self&&<PlayerToken p={self}/>}<div><small>{t.you}</small><strong>{self?.nickname||'—'}</strong></div></div>
  {pg&&<><div className="controller-stat"><small>{t.score}</small><strong data-testid="personal-score">{pg.score}</strong></div><div className="controller-stat"><small>{t.meeples}</small><strong>{pg.meeples}<span>/7</span></strong></div></>}
 </div>
 {pg&&game.expansions&&<div className="tk-mobile-goods parchment"><div className="tk-special-supply">{(['large','builder','pig'] as const).filter(k=>pg[k]!==undefined&&!(k==="pig"&&state.settings.simplified)).map(k=><span key={k} className={pg[k]?"available":"used"} title={pieceLabels[ru?'ru':'en'][k]}>{pieceIcons[k]} {pg[k]?"1":"0"}</span>)}</div>{game.expansions.traders&&<><LiveGoods players={game.players} self={pg.id} ru={ru} name={name}/><small>{ru?"Товары: +10 за большинство каждого вида в финале":"Goods: +10 for each majority at the end"}</small></>}</div>}
 {turn&&!finished&&game.phase!=="end"&&<div className="controller-progress" aria-label={ui.stepsLabel}>
   {[ui.place,ui.claim].map((label,i)=><div key={label} aria-current={i===step?'step':undefined} className={(i===step&&turn?'active ':i<step&&turn?'done ':'')+'controller-step'}><span>{i<step&&turn?'✓':i+1}</span><b>{label}</b></div>)}
 </div>}
 {finished&&reviewing&&<><section className="mobile-review-map"><div className="board-frame mobile-board"><Board game={game} colors={colors} hints={false} scoreHighlight={award?.nodes} scoreContext={award?.contextTiles}/></div></section><ScoreReview t={t} game={game} players={state.players} selected={selectedAward} onSelect={setSelectedAward} initialPlayer={session.id}/></>}
 {!finished&&<section className={'controller-map '+(mapVisibleByDefault?'full':mapExpanded?'expanded':'')}>
  {!mapVisibleByDefault&&<button type="button" className="controller-map-toggle" onClick={()=>setMapExpanded(v=>!v)} aria-expanded={mapExpanded}>{mapExpanded?ui.smaller:ui.showMap}<span aria-hidden="true">{mapExpanded?'−':'+'}</span></button>}
  {showMap&&<div className="board-frame mobile-board"><Board game={featureGame} rotation={game.phase==='meeple'?lastTile?.rotation||0:rotation} selected={selected} onSelect={turn&&game.phase==='tile'&&available&&!state.paused?(x,y)=>setSelected({x,y}):undefined} onFeatureSelect={turn&&game.phase==='meeple'&&available&&!state.paused?setFeature:undefined} selectedFeature={feature} colors={colors} hints={turn&&game.phase==='tile'&&state.settings.assistance}/>{state.paused&&<div className="pause-overlay">{t.paused}</div>}</div>}
 </section>}
 {turn&&!finished&&<section className="turn-panel parchment" key={game.phase}>
 {game.phase==='tile'&&<>
  <div className="tile-controls"><button data-testid="rotate-ccw" className="rotate-button" disabled={!interactive} onClick={()=>rotate(-1)} aria-label={ui.rotateLeft}><RotateIcon/><small>{ui.left}</small></button><TilePreview tileId={game.currentTile} rotation={rotation}/><button data-testid="rotate-cw" className="rotate-button" disabled={!interactive} onClick={()=>rotate(1)} aria-label={ui.rotateRight}><RotateIcon clockwise/><small>{ui.right}</small></button></div>
  <TileBonus id={game.currentTile} ru={ru}/>
  <p className="controller-tip" role="status">{canPlace?ui.positionSelected+(state.settings.assistance?' · '+(selectedIndex+1):''):legal.length?(state.settings.assistance?ui.tapMap:ui.tapMapOnly):t.noMoves}</p>
  {state.settings.assistance&&legal.length>0&&<div className="placement-list" role="group" aria-label={t.placementHint}>
   <button type="button" className="spot-arrow" disabled={!interactive||legal.length===1&&canPlace} onClick={()=>chooseSpot(-1)} aria-label={ui.prevSpot}>‹</button>
   <div className="spot-row">{legal.map((p,i)=><button type="button" className={selectedIndex===i?'selected':''} data-testid={'placement-'+p.x+'-'+p.y} key={p.x+','+p.y} disabled={!interactive} onClick={()=>setSelected({x:p.x,y:p.y})} ref={selectedIndex===i?selectedSpotRef:undefined} aria-pressed={selectedIndex===i} aria-label={ui.position+' '+(i+1)+' / '+legal.length}>{i+1}</button>)}</div>
   <button type="button" className="spot-arrow" disabled={!interactive||legal.length===1&&canPlace} onClick={()=>chooseSpot(1)} aria-label={ui.nextSpot}>›</button>
  </div>}
  <div className="controller-actions"><button data-testid="confirm-tile" className="primary big" disabled={!interactive||!canPlace} onClick={()=>selected&&send({type:'PLACE_TILE',...selected,rotation})}>{t.confirmTile} <span aria-hidden="true">→</span></button></div>
 </>}
 {game.phase==='meeple'&&<>
  <div className="controller-instruction"><h2>{t.selectFeature}</h2></div>
  {game.expansions&&<div className="tk-piece-options" role="group" aria-label={ru?"Выбор фигурки":"Choose a piece"}>{allPieces.map(choice=>{
    const k=choice.piece;
    return <button type="button" key={k} data-testid={"piece-"+k} className={piece===k&&choice.available?"selected":""} disabled={!interactive||!choice.available} aria-pressed={piece===k&&choice.available} onClick={()=>{setChosenPiece(k);setFeature(null)}}><span aria-hidden="true">{pieceIcons[k]}</span><div><b>{pieceLabels[language][k]}</b><small>{choice.available?pieceDescriptions[language][k]:pieceReasonLabels[language][choice.reason]}</small></div></button>;
  })}</div>}
  {piece==="builder"&&<p className="controller-tip">{ru?"Поставьте на свой город или дорогу. Продлите этот объект в будущем, чтобы сходить ещё раз.":"Place on your city or road. Extend it later to gain another turn."}</p>}
  {piece==="pig"&&<p className="controller-tip">{ru?"Свинка ставится только на ваше поле и добавляет очко за каждый завершённый город при большинстве.":"Place on your field to earn an extra point per completed city if you hold the majority."}</p>}
  <TileBonus id={lastTile?.tileId} ru={ru}/>
  <TilePreview className="controller-feature-tile" tileId={lastTile?.tileId||game.currentTile} rotation={lastTile?.rotation||0} features={validFeatures} selectedFeature={feature} onFeatureSelect={interactive?setFeature:undefined}/>
  <div className="feature-list">{features.map((f,i)=> <button key={f.id} className={feature===f.id?'selected':''} onClick={()=>setFeature(f.id)} disabled={!interactive} aria-pressed={feature===f.id}><span className={'controller-feature-icon '+f.kind} aria-hidden="true">{icons[f.kind]}</span>{ui[f.kind]}{features.filter(other=>other.kind===f.kind).length>1?' '+(features.slice(0,i).filter(other=>other.kind===f.kind).length+1):''}</button>)}</div>
  <div className="controller-actions"><button className="primary big" data-testid="confirm-meeple" disabled={!interactive||!feature||!validFeatures.includes(feature)} onClick={()=>feature&&validFeatures.includes(feature)&&send({type:'PLACE_MEEPLE',featureId:feature,...(game.expansions?{piece}:{})})}>{game.expansions?placePieceLabels[language][piece]:t.confirmMeeple}</button><button className="secondary big" data-testid="skip-meeple" disabled={!interactive} onClick={()=>send({type:'SKIP_MEEPLE'})}>{t.skipMeeple}</button></div>
 </>}
 {game.phase==='end'&&<><div className="controller-instruction"><h2 role="status">{ui.finishing}</h2></div>{interactive&&legacyEndRevision.current===state.revision&&<button className="secondary big" onClick={()=>send({type:'END_TURN'})}>{t.retry}</button>}</>}
 </section>}
 {!turn&&!finished&&<section className="waiting-turn parchment"><span className="controller-wait-icon" aria-hidden="true">{state.paused?'Ⅱ':'◷'}</span><h2>{state.paused?t.paused:t.otherTurn}</h2><p>{current?.nickname}</p>{current&&<PlayerToken p={current}/>}</section>}
 </>}
 {finished&&!reviewing&&<div className="results-overlay"><section className="parchment results"><Crest/><span className="eyebrow">{t.results}</span><h1>{t.winner}: {winner}</h1>{ranked.map((p,i)=>{const pp=state.players.find(q=>q.id===p.id);return <div key={p.id} className="score-player"><span>{i+1}</span>{pp&&<PlayerToken p={pp}/>}<strong>{pp?.nickname}</strong><b>{p.score}</b>{p.tradeBonus!==undefined&&<small>{ru?"Товары":"Goods"} +{p.tradeBonus}</small>}</div>})}{game.expansions?.traders&&<details className="tk-result-goods"><summary>{ru?'Бонусы за товары':'Goods bonuses'}</summary><GoodsBreakdown players={game.players} filter={host?'all':session.id} ru={ru} name={name}/></details>}<button className="primary big review-open" data-testid="open-score-review" onClick={()=>setReviewing(true)}>{review.review} →</button>{host?<button className="secondary big" data-testid="room-reset" onClick={reset}>{t.newGame}</button>:<button className="secondary big" onClick={exit}>{t.leave}</button>}</section></div>}
 </main>
}

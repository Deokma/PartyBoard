import {Practice} from './learn/Practice';
import {useEffect,useRef,useState,type FormEvent,type CSSProperties} from 'react';
import {MAX_PLAYERS,resolveDungeonHeroes} from '../../../packages/protocol/src/index';
import {tileDeckCounts} from '../../../packages/games/tile-kingdom/src/index';
import {GameIcon} from './GameIcon';
import {gameById} from './catalog';
import {getSession,isRoomCode,type RoomState,type Session,type Settings,type RoomAction,type Player} from './network';
import {copy,roomMessage,type Copy} from './i18n';
import {GUIDES} from './GameRules';
import './lobby.css';
import {DungeonHeroPortrait,HeroPicker} from './DungeonHeroes';
import {palette,hex} from '../../../packages/ui/src/index';
export {hex} from '../../../packages/ui/src/index';
export function Crest(){return <svg viewBox="0 0 48 52" aria-hidden="true"><path fill="#144c46" d="M2 4Q24-3 46 4v25Q45 41 24 51 3 41 2 29Z"/><path fill="#227366" d="M24 2Q35 1 44 5v24q-2 11-20 19Z"/><path fill="#fff3cd" d="M9 14h5v5h6v-9h8v9h6v-5h5v19H28v-5a4 4 0 0 0-8 0v5H9Z"/><path fill="#ffb452" d="m24 34 4 4-4 5-4-5Z"/></svg>}
export function Meeple(){return <svg viewBox="0 0 36 36" aria-hidden="true"><path d="M12 9a6 6 0 1 1 12 0l-2 5 8 4 2 6-5 2-4-4v9h-5l-1-8-1 8h-5v-9l-4 4-5-2 2-6 10-4Z" fill="currentColor" stroke="rgba(0,0,0,.29)" strokeWidth="1.2" strokeLinejoin="round"/></svg>}
export function PlayerToken({p}:{p:Player}){return <span className="player-token" style={{'--player-color':hex(p.color)} as CSSProperties}>{p.dungeonHero?<DungeonHeroPortrait hero={p.dungeonHero}/>:<Meeple/>}</span>}
export function JoinPanel({t,initialCode,working,error,onEdit,onJoin,onResume,back}:{
 t:Copy;initialCode:string;working:boolean;error:string;onEdit:()=>void;
 onJoin:(code:string,nickname:string)=>void;onResume:(session:Session)=>void;back:()=>void;
}){
 const [code,setCode]=useState(initialCode),[nickname,setNickname]=useState(()=>{try{return localStorage.getItem('partyboard.nickname')||''}catch{return ''}});
 const resume=isRoomCode(code)?getSession(code,'player'):null;
 const invalid=code.length>=4&&!isRoomCode(code);
 const feedback=invalid?roomMessage('Invalid room code',t):error;
 const submit=(e:FormEvent)=>{e.preventDefault();if(working)return;if(resume){onResume(resume);return}if(!isRoomCode(code)||!nickname.trim())return;try{localStorage.setItem('partyboard.nickname',nickname.trim())}catch{}onJoin(code,nickname.trim())};
 return <main className="center-screen join-screen">
   <form className="parchment join-form" onSubmit={submit} onChange={onEdit} aria-busy={working}>
     <header>
       <button type="button" className="text-button" onClick={back}>
         <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 10H3m6-6-6 6 6 6"/></svg>
         {t.back}
       </button>
       <h1>{t.join}</h1>
       {feedback?<p role="alert" className="join-alert">{feedback}</p>:<p>{resume?t.resumeHelp:t.joinPrompt}</p>}
     </header>
     <label>{t.enterCode}
       <input data-testid="join-code" className="code-input" autoCapitalize="characters" autoComplete="off" aria-invalid={invalid} readOnly={working}
         spellCheck={false} enterKeyHint="next" maxLength={4} pattern="[A-Z0-9]{4}" required value={code}
         onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))} placeholder="ABCD"/>
     </label>
     {resume?<button type="submit" className="primary big resume-room" data-testid="resume-room" disabled={working}>
       {t.resumeRoom}
     </button>:<>
     <label>{t.nickname}
       <input data-testid="nickname" autoComplete="nickname" maxLength={24} required value={nickname} readOnly={working}
         onChange={e=>setNickname(e.target.value)} placeholder={t.enterNick}/>
     </label>
     <button type="submit" className="primary big" data-testid="join-submit" disabled={working||!isRoomCode(code)||!nickname.trim()}>
       {working?t.joining:t.joinSubmit}
     </button>
     </>}
   </form>
 </main>
}
const modes:Record<string,{quick:[string,string];full:[string,string];first:[string,string]}>={
 'tile-kingdom':{quick:['35 плиток + старт','35 tiles + start'],full:['71 плитка + старт','71 tiles + start'],first:['Разместите первую плитку на общей карте.','Place the first tile on the shared board.']},
 'loot-betrayal':{quick:['Цель: уровень 4','Goal: level 4'],full:['Цель: уровень 8','Goal: level 8'],first:['На телефоне появятся ваши личные карты и экипировка.','Your private cards and equipment appear on your phone.']},
 'crown-conspiracy':{quick:['4 квартала · до 8 раундов','4 districts · up to 8 rounds'],full:['6 кварталов · до 12 раундов','6 districts · up to 12 rounds'],first:['Тайно выберите роль, не показывая телефон соседям.','Draft a role secretly; keep your screen private.']},
 'island-traders':{quick:['7 очков · до 12 раундов','7 points · up to 12 rounds'],full:['10 очков · до 20 раундов','10 points · up to 20 rounds'],first:['Выберите место для стартового поселения и дорогу.','Choose a starting outpost and road.']},
 'seven-horizons':{quick:['3 эпохи · 9 выборов','3 eras · 9 picks'],full:['3 эпохи · 12 выборов','3 eras · 12 picks'],first:['Все одновременно выберут по одной личной карте.','Everyone simultaneously selects one private card.']},
};
export function Lobby({t,state,session,available,send,exit}:{t:Copy;state:RoomState<unknown>;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void}){
 if(state.gameId==='loot-betrayal')state={...state,players:resolveDungeonHeroes(state.players)};
 const host=session.role==='host',me=state.players.find(p=>p.id===session.id),ru=t===copy.ru,lang=ru?0:1,tr=(r:string,e:string)=>ru?r:e;
 const game=gameById(state.gameId);
 const guide=GUIDES.find(g=>g.id===state.gameId)??GUIDES[0],meta=modes[guide.id],connected=state.players.filter(p=>p.connected).length,ready=state.players.filter(p=>p.connected&&p.ready).length;
 const allConnected=connected===state.players.length,canStart=available&&connected>=2&&allConnected;
 const [qr,setQr]=useState(''),[copyStatus,setCopyStatus]=useState<'idle'|'done'|'manual'>('idle');
 const linkRef=useRef<HTMLInputElement>(null);
 const invite=location.origin+location.pathname+'#/join?code='+state.code;
 useEffect(()=>{if(!host)return;let active=true;void import('qrcode').then(({default:qr})=>qr.toDataURL(invite,{width:256,margin:4,errorCorrectionLevel:'M',color:{dark:'#123c34',light:'#fffcf2'}})).then(url=>{if(active)setQr(url)}).catch(()=>{if(active)setQr('')});return()=>{active=false}},[invite,host]);
 useEffect(()=>{if(copyStatus!=='done')return;const id=setTimeout(()=>setCopyStatus('idle'),2200);return()=>clearTimeout(id)},[copyStatus]);
 useEffect(()=>{if(copyStatus==='manual'){linkRef.current?.focus();linkRef.current?.select()}},[copyStatus]);
 const setting=(change:Partial<Settings>)=>send({type:'SETTINGS',...state.settings,...change});
 const copyInvite=async()=>{try{await navigator.clipboard.writeText(invite);setCopyStatus('done')}catch{setCopyStatus('manual')}};
 const status=connected<2?t.minimum:!allConnected?tr('Дождитесь подключения всех или освободите место.','Wait for everyone to reconnect, or remove an offline seat.'):ready===connected?tr('Все готовы. Можно начинать!','Everybody is ready. Start the game!'):tr('Можно начать, но не все отметились готовыми.','You can start, but not everyone has marked ready.');
 const deckPlan=tileDeckCounts(state.players.length,state.settings);
 const modeInfo=guide.id==='tile-kingdom'?(deckPlan.total===71?meta.full[lang]:tr(deckPlan.total+' плиток + старт',deckPlan.total+' tiles + start')):(state.settings.short?meta.quick:meta.full)[lang];
 const shortInns=tileDeckCounts(state.players.length,{...state.settings,inns:true}).inns;
 const shortTraders=tileDeckCounts(state.players.length,{...state.settings,traders:true}).traders;
 const facts=<div className="lobby-facts">{!host&&<span>{state.settings.short?t.short:t.standard}</span>}<b data-testid="lobby-game-goal">{modeInfo}</b>{!host&&guide.id==='tile-kingdom'&&(state.settings.inns||state.settings.traders)&&<small>{[state.settings.inns?tr('Трактиры и соборы','Inns & Cathedrals'):'',state.settings.traders?tr('Купцы и строители','Traders & Builders'):''].filter(Boolean).join(' · ')}</small>}{!host&&<small>{state.settings.timerSeconds?state.settings.timerSeconds+t.sec+' · '+(guide.id==='seven-horizons'?tr('на выбор','per draft'):tr('на ход','per turn')):t.off}</small>}</div>;
 const roster=(slots:boolean)=><div className="player-list">{Array.from({length:slots?MAX_PLAYERS:state.players.length},(_,i)=>{const p=state.players[i];return p?<div className={'lobby-player '+(!p.connected?'seat-offline':p.ready?'seat-ready':'seat-online')} key={p.id} data-testid="room-player"><PlayerToken p={p}/><div><strong title={p.nickname}>{p.nickname}{p.id===session.id&&<small className="seat-you">{t.you}</small>}</strong><small data-testid="seat-status"><i aria-hidden="true"/>{p.connected?(p.ready?t.ready:t.notReady):t.offline}</small></div>{host&&<button className="icon-btn" title={t.remove} aria-label={t.remove+' '+p.nickname} disabled={!available} onClick={()=>send({type:'KICK',playerId:p.id})}>×</button>}</div>:<div className="lobby-player empty" key={i}><div className="empty-token">+</div><span>{t.empty}</span></div>})}</div>;
 const meter=<div className="lobby-progress" data-testid="lobby-progress"><div><b>{connected}/{MAX_PLAYERS}</b> {tr('в сети','connected')} <span>·</span> <b data-testid="lobby-ready-count">{ready}/{connected}</b> {tr('готовы','ready')}</div><div className="seat-meter" aria-hidden="true">{Array.from({length:MAX_PLAYERS},(_,i)=>{const p=state.players[i];return <span key={i} className={!p?'':!p.connected?'offline':p.ready?'ready':'online'}/>})}</div></div>;
 return <main className={'lobby '+(!host?'mobile-lobby':'')}><div className="lobby-backdrop" aria-hidden="true"/>
 <div className="room-heading"><div className="lobby-heading-title"><div className="royal-seal" aria-hidden="true"><GameIcon id={game.id}/></div><div><span className="eyebrow">{t.waiting}</span><h1>{game.name}</h1></div></div><button className="text-button lobby-leave" onClick={exit}>← {t.leave}</button></div>
 {host?<div className="lobby-grid">
 <section className="invite-panel parchment"><span className="eyebrow">{t.roomCode}</span><div className="room-code" data-testid="room-code">{state.code}</div>{qr&&<div className="qr-frame"><img className="qr" data-testid="lobby-qr" src={qr} alt={tr('QR-код для подключения с телефона','Scan QR to join on a phone')}/></div>}<p>{tr('Сканируйте QR-код камерой телефона или введите код на главной странице.','Scan this QR with your phone camera or enter the room code on the homepage.')}</p><button className="secondary" onClick={copyInvite} data-testid="lobby-copy">{copyStatus==='done'?t.copied:t.copy}</button><details open={copyStatus==='manual'||undefined} className="lobby-link"><summary>{tr('Показать ссылку','Show invite link')}</summary><input ref={linkRef} readOnly value={invite} aria-label={tr('Ссылка для входа','Join link')} onFocus={e=>e.target.select()}/>{copyStatus==='manual'&&<small role="status">{tr('Скопируйте выделенную ссылку вручную.','Copy the selected link manually.')}</small>}</details></section>
 <section className="players-panel parchment"><h2>{t.players}</h2>{meter}{roster(true)}</section>
 <section className="settings-panel parchment"><h2>{t.settings}</h2><label>{t.mode}<div className="segmented"><button disabled={!available} className={!state.settings.short?'selected':''} aria-pressed={!state.settings.short} onClick={()=>setting({short:false})}>{t.standard}</button><button data-testid="settings-short" disabled={!available} className={state.settings.short?'selected':''} aria-pressed={state.settings.short} onClick={()=>setting({short:true})}>{t.short}</button></div></label>{facts}<label>{guide.id==='seven-horizons'?tr('Время на выбор','Draft timer'):t.timer}<select disabled={!available} value={state.settings.timerSeconds} onChange={e=>setting({timerSeconds:+e.target.value})}><option value={0}>{t.off}</option>{[30,60,90,120].map(v=><option key={v} value={v}>{v}{t.sec}</option>)}</select></label>
 {guide.id==="tile-kingdom"&&<><label className="toggle"><input checked={state.settings.assistance} disabled={!available} onChange={e=>setting({assistance:e.target.checked})} type="checkbox"/>{t.hints}</label><label className="toggle"><input data-testid="settings-simplified" checked={Boolean(state.settings.simplified)} disabled={!available} onChange={e=>setting({simplified:e.target.checked})} type="checkbox"/>{t.simplified}</label><fieldset className="tk-expansion-settings"><legend>{tr('Дополнения','Expansions')}</legend><p className="tk-expansion-hint">{tr('Можно выбрать любое, оба или ни одного.','Choose either, both, or neither.')}</p>
 <label className="tk-expansion-option tk-inns-card"><input data-testid="expansion-inns" type="checkbox" checked={!!state.settings.inns} disabled={!available} onChange={e=>setting({inns:e.target.checked})}/><span className="tk-expansion-icon" aria-hidden="true">♜</span><span><b>{tr('Трактиры и соборы','Inns & Cathedrals')}</b><span className="tk-expansion-state">{state.settings.inns?tr('✓ Подключено','✓ Enabled'):tr('Не подключено','Not enabled')}</span><small>{state.settings.short?tr(shortInns+' из 18 плиток · очки ×2/×3 · большая фигурка',shortInns+' of 18 tiles · 2×/3× scoring · large meeple'):tr('+18 плиток · очки ×2/×3 · большая фигурка','+18 tiles · 2×/3× scoring · large meeple')}</small></span></label>
 <label className="tk-expansion-option tk-traders-card"><input data-testid="expansion-traders" type="checkbox" checked={!!state.settings.traders} disabled={!available} onChange={e=>setting({traders:e.target.checked})}/><span className="tk-expansion-icon" aria-hidden="true">⚒</span><span><b>{tr('Купцы и строители','Traders & Builders')}</b><span className="tk-expansion-state">{state.settings.traders?tr('✓ Подключено','✓ Enabled'):tr('Не подключено','Not enabled')}</span><small>{state.settings.short?tr(shortTraders+' из 24 плиток · товары · второй ход · свинка',shortTraders+' of 24 tiles · goods · extra turn · pig'):tr('+24 плитки · товары · второй ход · свинка','+24 tiles · goods · extra turn · pig')}</small></span></label>
 {state.settings.traders&&state.settings.simplified&&<small>{tr('В простом режиме поля и свинка не участвуют.','Farms and pigs are disabled in simplified mode.')}</small>}
 </fieldset></>}
 <details><summary>{t.showRules}</summary><p>{guide.goal[lang]} {meta.first[lang]}</p></details><div className="lobby-start"><p role="status" data-testid="lobby-start-status" className={canStart&&ready===connected?'all-ready':''}>{status}</p><button className="primary big" data-testid="game-start" disabled={!canStart} onClick={()=>send({type:'START_GAME'})}>{t.start}</button></div></section>
 </div>:<><section className="parchment mobile-ready"><div className="eyebrow">{t.roomCode} <strong data-testid="room-code">{state.code}</strong></div>{state.gameId==='loot-betrayal'&&me?<HeroPicker players={state.players} me={me} ru={ru} available={available} select={hero=>send({type:'DUNGEON_HERO',hero})}/>:me&&<PlayerToken p={me}/>}<h2>{me?.nickname||t.you}</h2>{state.gameId==='tile-kingdom'&&me&&<fieldset className="tile-color-picker" data-testid="tile-color-picker"><legend>{tr('Цвет фигурок','Meeple color')}</legend><p>{tr('Цвет уже назначен. Можно выбрать любой свободный.','Your color is assigned. Choose any available color.')}</p><div className="color-palette">{palette.map(([name,value,key])=>{const occupied=state.players.some(p=>p.id!==me.id&&hex(p.color)===value);return <button type="button" className={hex(me.color)===value?'selected':''} key={name} data-testid={'color-'+name} title={t[key]+(occupied?tr(' · занят',' · taken'):'')} aria-label={t[key]} aria-pressed={hex(me.color)===value} disabled={!available||occupied} style={{'--player-color':value} as CSSProperties} onClick={()=>send({type:'TILE_COLOR',color:name})}><Meeple/></button>})}</div></fieldset>}<p>{t.waitingHost}</p>{state.gameId!=='loot-betrayal'&&facts}<button className={me?.ready?'secondary big':'primary big'} data-testid="turn-ready" aria-pressed={!!me?.ready} disabled={!available} onClick={()=>send({type:'READY',ready:!me?.ready})}>{me?.ready?'✓ '+t.ready:t.readyToggle}</button>{state.gameId==='loot-betrayal'&&facts}<Practice id={game.id} ru={lang===0}/><small className="lobby-first">{meta.first[lang]}</small></section><section className="parchment lobby-mobile-roster"><h2>{t.players}</h2>{meter}{roster(false)}</section></>}
 </main>
}

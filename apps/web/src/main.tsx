import {useEffect,useRef,useState,useMemo,lazy,Suspense,Component,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {createRoom,joinRoom,websocketUrl,saveSession,getSession,clearSession,type RoomState,type Session,type RoomAction,type Language,type Connection} from './network';
import {copy,roomMessage,type Copy} from './i18n';
import {Crest,JoinPanel,Lobby} from './screens';
import queen from './art/queen.svg';
import type {PublicHorizon} from '../../../packages/games/seven-horizons/src/index';
import type {PublicIsland} from '../../../packages/games/island-traders/src/index';
import type {PublicCourt} from '../../../packages/games/crown-conspiracy/src/index';
import type {PublicDungeon} from '../../../packages/games/loot-betrayal/src/index';
import type {PublicGame} from '../../../packages/games/tile-kingdom/src/index';
import {Landing,GamePicker,Icon} from './Landing';
import {gameById,themeFor} from './catalog';
import {RulesDialog} from './GameRules';
import {sampleServerClock,ServerClockContext,type ClockAnchor} from './serverClock';
import '@fontsource/lora/700.css';
import '@fontsource-variable/nunito-sans';
import './style.css';
import './library.css';
import './mobile-controls.css';

type AnyRoom=RoomState<PublicGame|PublicDungeon|PublicCourt|PublicIsland|PublicHorizon>;
const Match=lazy(()=>import('./match').then(m=>({default:m.Match})));
const DungeonMatch=lazy(()=>import('./Dungeon').then(m=>({default:m.DungeonMatch})));
const CourtMatch=lazy(()=>import('./Court').then(m=>({default:m.CourtMatch})));
const IslandMatch=lazy(()=>import('./Island').then(m=>({default:m.IslandMatch})));
const HorizonMatch=lazy(()=>import('./Horizon').then(m=>({default:m.HorizonMatch})));

const nav=(path:string)=>{location.hash=path};
export const read=(k:string,fallback:string)=>{try{return localStorage.getItem(k)||fallback}catch{return fallback}};
export const store=(k:string,v:string)=>{try{localStorage.setItem(k,v)}catch{/* ignore */}};
function useHash(){const [hash,setHash]=useState(location.hash.slice(1)||'/');useEffect(()=>{const cb=()=>setHash(location.hash.slice(1)||'/');window.addEventListener('hashchange',cb);return()=>window.removeEventListener('hashchange',cb)},[]);return hash;}
function useRoom(session:Session|null){
 const [state,setState]=useState<AnyRoom|null>(null),[connection,setConnection]=useState<Connection>('connecting'),[error,setError]=useState(''),[pending,setPending]=useState(false);
 const [ended,setEnded]=useState(''),[attempt,setAttempt]=useState(0);
 const [clock,setClock]=useState<ClockAnchor|null>(null);
 const socket=useRef<WebSocket|null>(null),last=useRef<AnyRoom|null>(null),wait=useRef<{id:string;revision:number;leaving:boolean;timeout:ReturnType<typeof setTimeout>}|null>(null);
 function clearPending(){if(wait.current)clearTimeout(wait.current.timeout);wait.current=null;setPending(false)}
 useEffect(()=>{
  let stopped=false,terminal=false,retry:ReturnType<typeof setTimeout>|undefined,delay=750,failedOpens=0;
  last.current=null;setState(null);setClock(null);setEnded('');setError('');clearPending();setConnection('connecting');
  if(!session)return;
  function connect(){
   if(stopped)return;
   setConnection('connecting');
   let ws:WebSocket;
   try{ws=new WebSocket(websocketUrl(session!.code))}catch{terminal=true;setEnded('Unavailable');setConnection('offline');return}
   socket.current=ws;
   ws.onopen=()=>{if(!stopped)ws.send(JSON.stringify({v:1,type:'AUTH',token:session!.token}))};
   ws.onmessage=e=>{
    if(stopped)return;
    try{
     const message=JSON.parse(String(e.data));
     if(message.v!==1)return;
     if(message.type==='STATE'&&message.state&&typeof message.state.revision==='number'){
      // Resample on every STATE, including reconnects without a new revision.
      setClock(sampleServerClock(message.state.serverTime));
      last.current=message.state;setState(message.state);setConnection('online');delay=750;
      if(wait.current&&!wait.current.leaving&&message.state.revision>wait.current.revision)clearPending();
     }else if(message.type==='ERROR'){
      setError(String(message.message||'Action rejected'));if(!message.id||message.id===wait.current?.id)clearPending();
     }
    }catch{setError('Invalid server message')}
   };
   ws.onerror=()=>{if(!stopped)setConnection('offline')};
   ws.onclose=(event)=>{
    if(stopped)return;
    if(socket.current===ws)socket.current=null;
    const leaving=wait.current?.leaving;
    clearPending();setConnection('offline');
    if(['Room closed','Room expired','Invalid session','Session revoked','Reconnected'].includes(event.reason)){
     terminal=true;setError('');last.current=null;setState(null);
     if(event.reason!=='Reconnected')clearSession(session!);
     setEnded(leaving&&event.reason==='Session revoked'?'Left':event.reason);
     return;
    }
    // Closed rooms can reject the upgrade before sending a WebSocket close reason.
    // Bound attempts only on the initial open. A game in progress keeps reconnecting.
    if(!last.current&&navigator.onLine&&++failedOpens>=3){
     terminal=true;setEnded('Unavailable');return;
    }
    if(!navigator.onLine)return;
    retry=setTimeout(connect,delay+Math.random()*200);delay=Math.min(12000,delay*2);
   };
  }
  connect();
  const wake=()=>{if(!terminal&&document.visibilityState==='visible'&&!socket.current){if(retry)clearTimeout(retry);if(!stopped)connect();}};
  window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);
  return()=>{stopped=true;if(retry)clearTimeout(retry);const ws=socket.current;socket.current=null;if(ws){ws.onclose=null;ws.close()}if(wait.current)clearTimeout(wait.current.timeout);wait.current=null;window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake)};
 },[session?.code,session?.token,attempt]);
 const send=(action:RoomAction)=>{
  if(socket.current?.readyState!==WebSocket.OPEN||!last.current||wait.current)return false;
  setError('');const id=crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
  const revision=last.current.revision;
  wait.current={id,revision,leaving:action.type==='LEAVE',timeout:setTimeout(()=>{clearPending();setError('Action response timed out')},12000)};
  setPending(true);
  try{socket.current.send(JSON.stringify({v:1,type:'ACTION',id,revision,action}));return true;}catch{clearPending();setError('Connection lost');return false}
 };
 return {state,clock,connection,error,setError,pending,send,ended,retry:()=>setAttempt(n=>n+1)};
}
// A failed lazy chunk must not strand a player after a new client release.
// A full reload fetches the latest index and reuses the saved seat.
class MatchBoundary extends Component<{t:Copy;children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){
    if(!this.state.failed)return this.props.children;
    const {t}=this.props;
    return <main className="center-screen room-recovery" role="alert">
      <div className="loading-mark"><Crest/></div>
      <h2>{t.loadFailure}</h2><p>{t.reloadHelp}</p>
      <button className="primary big" data-testid="match-reload" onClick={()=>location.reload()}>{t.retry}</button>
    </main>;
  }
}

type LiveMatchProps = {
  t: Copy;
  state: AnyRoom;
  session: Session;
  available: boolean;
  send: (action: RoomAction) => boolean;
  exit: () => void;
};

// Loading one room should never initialize the other four games.
function LiveMatch({state,...props}:LiveMatchProps){
  switch(state.gameId){
    case 'loot-betrayal':return <DungeonMatch state={state as RoomState<PublicDungeon>} {...props}/>;
    case 'crown-conspiracy':return <CourtMatch state={state as RoomState<PublicCourt>} {...props}/>;
    case 'island-traders':return <IslandMatch state={state as RoomState<PublicIsland>} {...props}/>;
    case 'seven-horizons':return <HorizonMatch state={state as RoomState<PublicHorizon>} {...props}/>;
    default:return <Match state={state as RoomState<PublicGame>} {...props}/>;
  }
}

function App(){
 const hash=useHash();
 const [lang,setLang]=useState<Language>(read('partyboard.language','ru')==='en'?'en':'ru');
 const [sound,setSound]=useState(+read('partyboard.sound','35'));
 const [newSession,setNewSession]=useState<Session|null>(null);
 const [fatal,setFatal]=useState('');
 const t=copy[lang];useEffect(()=>{document.documentElement.lang=lang;store('partyboard.language',lang)},[lang]);
 useEffect(()=>store('partyboard.sound',String(sound)),[sound]);
 const [path,query]=hash.split('?');const segments=path.split('/').filter(Boolean);const mode=segments[0]||'home';
 const code=(segments[1]||new URLSearchParams(query).get('code')||'').toUpperCase();
 const game=gameById(new URLSearchParams(query).get('game')),gameId=game.id;
 const role=mode==='room'?'host':mode==='play'?'player':null;
 const session=useMemo(()=>role&&code?(newSession?.code===code&&newSession.role===role?newSession:getSession(code,role)):null,[role,code,newSession]);
 const room=useRoom(session);
 const [working,setWorking]=useState(false);
 const enter=(s:Session)=>{saveSession(s);setNewSession(s);setFatal('');nav('/'+(s.role==='host'?'room':'play')+'/'+s.code)};
 const make=async()=>{if(working)return;setWorking(true);setFatal('');try{enter(await createRoom(lang,gameId))}catch(e){setFatal((e as Error).message)}finally{setWorking(false)}};
 const doJoin=async(code:string,nickname:string,color:string)=>{if(working)return;setWorking(true);setFatal('');try{const existing=getSession(code,'player');if(existing){enter(existing);return}enter(await joinRoom(code,nickname,color));}catch(e){setFatal((e as Error).message)}finally{setWorking(false)}};
 const go=(dest:string)=>{setFatal('');nav(dest)};
 const backToMenu=()=>{setNewSession(null);go('/')};
 const leaveForHome=useRef(false);
 const goHome=()=>{location.assign(import.meta.env.BASE_URL)};
 useEffect(()=>{
   if(room.ended==='Left'){
     const home=leaveForHome.current;leaveForHome.current=false;
     setNewSession(null);setFatal('');
     if(home)goHome();else nav('/');
   }
 },[room.ended]);
 useEffect(()=>{if(room.error&&!room.pending)leaveForHome.current=false},[room.error,room.pending]);
 const leave=(home=false)=>{
   if(!session){if(home)goHome();return}
   // During a match the server preserves the seat and its turn order. Closing
   // just this socket keeps the same reconnect path as a suspended phone.
   if(session.role==='player'&&room.state?.status!=='LOBBY'){
     if(!confirm(t.disconnectConfirm))return;
     setNewSession(null);
     if(home)goHome();else go('/join?code='+session.code);
     return;
   }
   if(!confirm(session.role==='host'?t.closeConfirm:t.leaveConfirm))return;
   // Only the Worker's acknowledgement releases the seat. A delayed or
   // rejected LEAVE must not strand the host outside an active room.
   if(room.send({type:'LEAVE'}))leaveForHome.current=home;
   else room.setError(t.waitBeforeLeaving);
 };
 const exit=()=>leave();
 const brandClick=()=>{
   if(!session||room.ended||room.state?.status==='CLOSED')goHome();
   else leave(true);
 };
 useEffect(()=>{window.scrollTo({top:0,behavior:"instant"})},[mode]);
 const isRoom=Boolean(role&&session);
 const lastGame=useRef<{board:number;score:number}|null>(null);
 useEffect(()=>{
  const g=room.state?.game;if(!g||!("board" in g)){lastGame.current=null;return}
  const current={board:g.board.length,score:g.players.reduce((sum,p)=>sum+p.score,0)},previous=lastGame.current;lastGame.current=current;
  if(previous&&(current.board>previous.board||current.score>previous.score)&&sound>0)playChime(sound,current.score>previous.score);
 },[room.state?.revision,sound]);
 const currentGame=gameById(room.state?.gameId??gameId);
 useEffect(()=>{document.title=mode==='host'||isRoom?currentGame.name+' · PartyBoard':'PartyBoard'},[currentGame,mode,isRoom]);
 return <div data-game={currentGame.id} style={themeFor(currentGame,role==='player')} className={'app '+(isRoom?(role==='host'?'host-shell':'player-shell'):'home-shell')}>
  <header className="topbar"><button className="brand" onClick={brandClick} aria-label="PartyBoard"><img className="brand-mark" src={queen} alt="" aria-hidden="true"/><span>Party<span>Board</span></span></button>
   <div className="top-controls">{isRoom&&<span className={'connection '+room.connection} data-testid="connection-status"><i/>{t[room.connection==='online'?'connected':room.connection]}</span>}
   {isRoom&&role==='host'&&<button className="icon-btn full" title={t.fullscreen} aria-label={t.fullscreen} onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen?.()}}><Icon name="fullscreen"/></button>}
   <RulesDialog t={t} gameId={room.state?.gameId??gameId} active={room.state?.status==='IN_GAME'}/><details className="audio"><summary title={t.sound}><Icon name={sound?'sound':'muted'}/></summary><label>{t.volume}<input aria-label={t.volume} type="range" min="0" max="100" value={sound} onChange={e=>setSound(+e.target.value)}/></label></details>
   <button className="language" onClick={()=>setLang(lang==='ru'?'en':'ru')}>{lang==='ru'?'RU / EN':'EN / RU'}</button>
   </div>
  </header>
  {fatal&&mode==='host'&&<div role="alert" className="error-banner">{roomMessage(fatal,t,true)}<button aria-label={t.dismiss} onClick={()=>setFatal('')}>×</button></div>}
  {isRoom&&room.error&&<div role="alert" className="error-banner">{roomMessage(room.error,t)}<button aria-label={t.dismiss} onClick={()=>room.setError('')}>×</button></div>}
  {!isRoom&&mode==='home'&&<Landing t={t} go={go}/>}
  {!isRoom&&mode==='host'&&<GamePicker t={t} go={go} game={game} working={working} make={make}/>}
  {!isRoom&&(mode==='join'||role==='player')&&<JoinPanel key={code} t={t} initialCode={code} working={working} error={roomMessage(fatal,t,true)} onEdit={()=>setFatal('')} onJoin={doJoin} onResume={enter} back={()=>go('/')}/>}
  {!isRoom&&role==='host'&&<main className="center-screen"><h2>{t.joinMissing}</h2><button className="primary" onClick={()=>go('/host')}>{t.create}</button></main>}
  {isRoom&&!room.state&&<main className="center-screen room-recovery">
    <div className="loading-mark"><Crest/></div>
    {room.ended==='Unavailable'?<>
      <h2>{t.unavailable}</h2><p>{t.unavailableHelp}</p>
      <button className="primary big" data-testid="room-retry" onClick={room.retry}>{t.retry}</button>
    </>:room.ended&&room.ended!=='Left'?<div role="status" data-testid="room-ended">
      <h2>{room.ended==='Reconnected'?t.otherTab:room.ended==='Session revoked'||room.ended==='Invalid session'?t.sessionEnded:t.closed}</h2>
      <p>{room.ended==='Reconnected'?t.otherTabHelp:t.expiredHelp}</p>
    </div>:<><h2>{t.waitingState}</h2><p>{room.connection==='offline'?t.offline:t.connecting}</p></>}
    <button className="secondary" data-testid="room-back" onClick={backToMenu}>{t.back}</button>
  </main>}
  {room.state&&session&&room.state.status==='LOBBY'&&<Lobby t={t} state={room.state} session={session} available={!room.pending&&room.connection==='online'} send={room.send} exit={exit}/>}
  {room.state&&session&&(room.state.status==='IN_GAME'||room.state.status==='FINISHED')&&room.state.game&&
    <MatchBoundary t={t} key={session.code+room.state.gameId}>
    <Suspense fallback={<main className="center-screen"><div className="loading-mark"><Crest/></div><h2>{t.waitingState}</h2></main>}>
      <ServerClockContext.Provider value={room.clock}>
      <LiveMatch t={t} state={room.state} session={session} available={!room.pending&&room.connection==='online'&&!room.state.paused}
        send={room.send} exit={exit}/>
      </ServerClockContext.Provider>
    </Suspense>
    </MatchBoundary>}
  {room.state?.status==='CLOSED'&&<main className="center-screen"><h1>{t.closed}</h1><button className="primary" onClick={backToMenu}>{t.back}</button></main>}
  {!isRoom&&(mode==='home'?<footer className="landing-footer" data-testid="landing-footer">
    <div className="landing-footer-inner">
      <div className="landing-footer-brand"><img src={queen} alt="" aria-hidden="true"/><div><strong>PartyBoard</strong><small>{t.copyright}</small></div></div>
      <div className="landing-footer-actions">
        <button data-testid="footer-choose" onClick={()=>window.scrollTo({top:0})}><Icon name="monitor"/>{t.choose}</button>
        <button data-testid="footer-join" onClick={()=>go('/join')}><Icon name="phone"/>{t.join}</button>
      </div>
    </div>
  </footer>:<footer>{t.copyright} <span>◆</span> PartyBoard</footer>)}
 </div>
}
let audio:AudioContext|undefined;
function playChime(volume:number,score:boolean){try{audio??=new AudioContext();if(audio.state==='suspended')return;const freqs=score?[480,640]:[180];for(let i=0;i<freqs.length;i++){const o=audio.createOscillator(),g=audio.createGain();const start=audio.currentTime+i*.055;o.type='sine';o.frequency.value=freqs[i];g.gain.setValueAtTime(0.001,start);g.gain.exponentialRampToValueAtTime(Math.max(.002,volume/1600),start+.008);g.gain.exponentialRampToValueAtTime(.001,start+.11);o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+.12)}}catch{/* browsers may disable audio */}}
if(typeof window!=='undefined')window.addEventListener('pointerdown',()=>{try{audio??=new AudioContext();void audio.resume()}catch{/* ignore */}},{once:true});
createRoot(document.getElementById('root')!).render(<App/>);

import {useEffect,useRef,useState,useMemo,lazy,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {createRoom,joinRoom,websocketUrl,saveSession,getSession,clearSession,type RoomState,type Session,type RoomAction,type Language,type Connection} from './network';
import {copy} from './i18n';
import {Crest,Landscape,JoinPanel,Lobby} from './screens';
const Match=lazy(()=>import('./match').then(m=>({default:m.Match})));
import './style.css';

const nav=(path:string)=>{location.hash=path};
export const read=(k:string,fallback:string)=>{try{return localStorage.getItem(k)||fallback}catch{return fallback}};
export const store=(k:string,v:string)=>{try{localStorage.setItem(k,v)}catch{/* ignore */}};
function useHash(){const [hash,setHash]=useState(location.hash.slice(1)||'/');useEffect(()=>{const cb=()=>setHash(location.hash.slice(1)||'/');window.addEventListener('hashchange',cb);return()=>window.removeEventListener('hashchange',cb)},[]);return hash;}
function useRoom(session:Session|null){
 const [state,setState]=useState<RoomState|null>(null),[connection,setConnection]=useState<Connection>('connecting'),[error,setError]=useState(''),[pending,setPending]=useState(false);
 const socket=useRef<WebSocket|null>(null),last=useRef<RoomState|null>(null),wait=useRef<{id:string;revision:number;timeout:ReturnType<typeof setTimeout>}|null>(null);
 function clearPending(){if(wait.current)clearTimeout(wait.current.timeout);wait.current=null;setPending(false)}
 useEffect(()=>{
  let stopped=false,terminal=false,retry:ReturnType<typeof setTimeout>|undefined,delay=750;
  last.current=null;setState(null);setError('');clearPending();setConnection('connecting');
  if(!session)return;
  function connect(){
   if(stopped)return;
   setConnection('connecting');
   let ws:WebSocket;
   try{ws=new WebSocket(websocketUrl(session!.code))}catch(e){setError((e as Error).message);setConnection('offline');return}
   socket.current=ws;
   ws.onopen=()=>{if(!stopped)ws.send(JSON.stringify({v:1,type:'AUTH',token:session!.token}))};
   ws.onmessage=e=>{
    if(stopped)return;
    try{
     const message=JSON.parse(String(e.data));
     if(message.v!==1)return;
     if(message.type==='STATE'&&message.state&&typeof message.state.revision==='number'){
      last.current=message.state;setState(message.state);setConnection('online');delay=750;
      if(wait.current&&message.state.revision>wait.current.revision)clearPending();
     }else if(message.type==='ERROR'){
      setError(String(message.message||'Action rejected'));if(!message.id||message.id===wait.current?.id)clearPending();
     }
    }catch{setError('Invalid server message')}
   };
   ws.onerror=()=>{if(!stopped)setConnection('offline')};
   ws.onclose=(event)=>{
    if(stopped)return;
    if(socket.current===ws)socket.current=null;
    clearPending();setConnection('offline');
    if(['Room closed','Room expired','Invalid session','Session revoked','Reconnected'].includes(event.reason)){terminal=true;setError(event.reason);last.current=null;setState(null);if(event.reason!=='Reconnected')clearSession(session!);return;}
    retry=setTimeout(connect,delay+Math.random()*200);delay=Math.min(12000,delay*2);
   };
  }
  connect();
  const wake=()=>{if(!terminal&&document.visibilityState==='visible'&&!socket.current){if(retry)clearTimeout(retry);if(!stopped)connect();}};
  window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);
  return()=>{stopped=true;if(retry)clearTimeout(retry);const ws=socket.current;socket.current=null;if(ws){ws.onclose=null;ws.close()}if(wait.current)clearTimeout(wait.current.timeout);wait.current=null;window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake)};
 },[session?.code,session?.token]);
 const send=(action:RoomAction)=>{
  if(socket.current?.readyState!==WebSocket.OPEN||!last.current||wait.current)return false;
  setError('');const id=crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
  const revision=last.current.revision;
  wait.current={id,revision,timeout:setTimeout(()=>{clearPending();setError('Action response timed out')},12000)};
  setPending(true);
  try{socket.current.send(JSON.stringify({v:1,type:'ACTION',id,revision,action}));return true;}catch{clearPending();setError('Connection lost');return false}
 };
 return {state,connection,error,setError,pending,send};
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
 const role=mode==='room'?'host':mode==='play'?'player':null;
 const session=useMemo(()=>role&&code?(newSession?.code===code&&newSession.role===role?newSession:getSession(code,role)):null,[role,code,newSession]);
 const room=useRoom(session);
 const [working,setWorking]=useState(false);
 const enter=(s:Session)=>{saveSession(s);setNewSession(s);setFatal('');nav('/'+(s.role==='host'?'room':'play')+'/'+s.code)};
 const make=async()=>{if(working)return;setWorking(true);setFatal('');try{enter(await createRoom(lang))}catch(e){setFatal((e as Error).message)}finally{setWorking(false)}};
 const doJoin=async(code:string,nickname:string,color:string)=>{setWorking(true);setFatal('');try{const existing=getSession(code,'player');if(existing){enter(existing);return}enter(await joinRoom(code,nickname,color));}catch(e){setFatal((e as Error).message)}finally{setWorking(false)}};
 const exit=()=>{if(session){clearSession(session);setNewSession(null)}nav('/')};
 const go=(dest:string)=>{setFatal('');nav(dest)};
 const isRoom=Boolean(role&&session);
 const lastGame=useRef<{board:number;score:number}|null>(null);
 useEffect(()=>{
  const g=room.state?.game;if(!g){lastGame.current=null;return}
  const current={board:g.board.length,score:g.players.reduce((sum,p)=>sum+p.score,0)},previous=lastGame.current;lastGame.current=current;
  if(previous&&(current.board>previous.board||current.score>previous.score)&&sound>0)playChime(sound,current.score>previous.score);
 },[room.state?.revision,sound]);
 return <div className={'app '+(isRoom?(role==='host'?'host-shell':'player-shell'):'home-shell')}>
  <header className="topbar"><button className="brand" onClick={()=>!isRoom&&go('/')} aria-label="PartyBoard"><Crest/><span>Party<span>Board</span></span></button>
   <div className="top-controls">{isRoom&&<span className={'connection '+room.connection} data-testid="connection-status"><i/>{t[room.connection==='online'?'connected':room.connection]}</span>}
   {isRoom&&role==='host'&&<button className="icon-btn full" title={t.fullscreen} onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen?.()}}>⛶</button>}
   <details className="audio"><summary title={t.sound}>{sound?'♫':'♩'}</summary><label>{t.volume}<input aria-label={t.volume} type="range" min="0" max="100" value={sound} onChange={e=>setSound(+e.target.value)}/></label></details>
   <button className="language" onClick={()=>setLang(lang==='ru'?'en':'ru')}>{lang==='ru'?'RU / EN':'EN / RU'}</button>
   </div>
  </header>
  {fatal&&<div role="alert" className="error-banner">{fatal}<button onClick={()=>setFatal('')}>×</button></div>}
  {isRoom&&room.error&&<div role="alert" className="error-banner">{room.error}<button onClick={()=>room.setError('')}>×</button></div>}
  {!isRoom&&mode==='home'&&<main className="landing"><div className="hero"><Landscape/><div className="hero-ornament" aria-hidden="true"><i/><i/><i/><i/></div><div className="hero-content"><span className="eyebrow"><i/> {t.subtitle}</span><h1 className="hero-title">Party<span>Board</span></h1><h2 className="hero-tagline">{t.tagline}</h2><p>{t.intro}</p><div className="hero-actions"><button className="primary big" data-testid="create-room" onClick={()=>go('/host')}>{t.host}<small>{t.hostNote}</small></button><button className="secondary big" data-testid="join-room" onClick={()=>go('/join')}>{t.join}<small>{t.joinNote}</small></button></div></div><div className="kingdom-plaque"><div className="plaque-crest"><Crest/></div><div><span className="eyebrow">{t.feature}</span><strong>Tile Kingdom</strong></div><span className="plaque-diamond" aria-hidden="true">◆</span></div></div><div className="featured"><div className="mini-icon"><Crest/></div><div><span className="eyebrow">{t.feature}</span><h2>{t.tileName}</h2><p>{t.tileDescription}</p></div><span className="metadata">{t.playerCount} · {t.length}</span></div></main>}
  {!isRoom&&mode==='host'&&<main className="center-screen host-choice"><button className="text-button" onClick={()=>go('/')}>← {t.back}</button><h1>{t.choose}</h1><div className="game-card"><Landscape/><div className="game-card-caption"><span className="eyebrow">{t.feature}</span><h2>{t.tileName}</h2><p>{t.tileDescription}</p><span className="metadata">{t.playerCount} · {t.length}</span></div></div><button className="primary big" data-testid="host-create-submit" onClick={make} disabled={working}>{working?t.joining:t.create}</button></main>}
  {!isRoom&&(mode==='join'||role==='player')&&<JoinPanel t={t} initialCode={code} working={working} onJoin={doJoin} back={()=>go('/')}/>}
  {!isRoom&&role==='host'&&<main className="center-screen"><h2>{t.joinMissing}</h2><button className="primary" onClick={()=>go('/host')}>{t.create}</button></main>}
  {isRoom&&!room.state&&<main className="center-screen"><div className="loading-mark"><Crest/></div><h2>{t.waitingState}</h2><p>{room.connection==='offline'?t.offline:t.connecting}</p><button className="secondary" onClick={exit}>{t.back}</button></main>}
  {room.state&&session&&room.state.status==='LOBBY'&&<Lobby t={t} state={room.state} session={session} available={!room.pending&&room.connection==='online'} send={room.send} exit={exit}/>}
  {room.state&&session&&(room.state.status==='IN_GAME'||room.state.status==='FINISHED')&&room.state.game&&<Suspense fallback={<main className="center-screen"><div className="loading-mark"><Crest/></div><h2>{t.waitingState}</h2></main>}><Match t={t} state={room.state} session={session} available={!room.pending&&room.connection==='online'&&!room.state.paused} send={room.send} exit={exit}/></Suspense>}
  {room.state?.status==='CLOSED'&&<main className="center-screen"><h1>{t.closed}</h1><button className="primary" onClick={exit}>{t.back}</button></main>}
  {!isRoom&&<footer>{t.copyright} <span>◆</span> PartyBoard</footer>}
 </div>
}
let audio:AudioContext|undefined;
function playChime(volume:number,score:boolean){try{audio??=new AudioContext();if(audio.state==='suspended')return;const freqs=score?[480,640]:[180];for(let i=0;i<freqs.length;i++){const o=audio.createOscillator(),g=audio.createGain();const start=audio.currentTime+i*.055;o.type='sine';o.frequency.value=freqs[i];g.gain.setValueAtTime(0.001,start);g.gain.exponentialRampToValueAtTime(Math.max(.002,volume/1600),start+.008);g.gain.exponentialRampToValueAtTime(.001,start+.11);o.connect(g);g.connect(audio.destination);o.start(start);o.stop(start+.12)}}catch{/* browsers may disable audio */}}
if(typeof window!=='undefined')window.addEventListener('pointerdown',()=>{try{audio??=new AudioContext();void audio.resume()}catch{/* ignore */}},{once:true});
createRoot(document.getElementById('root')!).render(<App/>);

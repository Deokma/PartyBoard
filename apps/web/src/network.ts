import type { PublicGame } from '../../../packages/games/tile-kingdom/src/index';
import type { Action, Session, Language, RoomState as ProtocolRoomState, RoomSettings } from '../../../packages/protocol/src/index';
export type { Session, Language, Player } from '../../../packages/protocol/src/index';
export type RoomState<G=PublicGame>=ProtocolRoomState<G>;
export type Settings=RoomSettings;
export type RoomAction=Action;
export type Connection='connecting'|'online'|'offline';
const key=(code:string,role:Session['role'])=>'partyboard.session.'+role+'.'+code;
export function saveSession(s:Session){try{localStorage.setItem(key(s.code,s.role),JSON.stringify(s));}catch{/* storage unavailable */}}
export function getSession(code:string,role:Session['role']):Session|null{try{const raw=localStorage.getItem(key(code,role));if(!raw)return null;const s=JSON.parse(raw) as Session;return s.code===code&&s.role===role&&typeof s.token==='string'&&typeof s.id==='string'?s:null;}catch{return null;}}
export function clearSession(s:Session){try{localStorage.removeItem(key(s.code,s.role));}catch{/* storage unavailable */}}
function apiBase(){const configured=import.meta.env.VITE_API_URL?.trim();if(configured)return configured.replace(/\/$/,'');if(import.meta.env.DEV)return 'http://localhost:8787';throw new Error('Backend URL not configured. Set VITE_API_URL.');}
async function request(path:string,body:unknown):Promise<Session>{
 const r=await fetch(apiBase()+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 let data:unknown;try{data=await r.json()}catch{throw new Error('Server response '+r.status)}
 if(!r.ok){const err=data as {message?:string;error?:string};throw new Error(String(err.message||err.error||r.status))}
 const s=data as Session;if(!s||typeof s.token!=='string'||typeof s.code!=='string'||typeof s.id!=='string'||!['host','player'].includes(s.role))throw new Error('Invalid server response');
 saveSession(s);return s;
}
export function createRoom(language:Language,gameId="tile-kingdom"){return request('/api/rooms',{language,gameId});}
export function joinRoom(code:string,nickname:string,color:string){return request('/api/rooms/'+encodeURIComponent(code)+'/join',{nickname,color});}
export function websocketUrl(code:string){const url=new URL(apiBase()+'/api/rooms/'+encodeURIComponent(code)+'/ws');url.protocol=url.protocol==='https:'?'wss:':'ws:';return url.toString();}

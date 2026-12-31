import type { PublicGame } from '../../../packages/games/tile-kingdom/src/index';
import type { Action, Session, Language, RoomState as ProtocolRoomState, RoomSettings } from '../../../packages/protocol/src/index';
export type { Session, Language, Player } from '../../../packages/protocol/src/index';
export type RoomState<G=PublicGame>=ProtocolRoomState<G>;
export type Settings=RoomSettings;
export type RoomAction=Action;
export type Connection='connecting'|'online'|'offline';
// Match the room alphabet used by the Worker. Avoid sending impossible codes.
export const isRoomCode=(code:string)=>/^[A-HJ-NP-Z2-9]{4}$/.test(code);
const key=(code:string,role:Session['role'])=>'partyboard.session.'+role+'.'+code;
// Some embedded browsers disable local storage. Keep the seat usable in that
// tab until it is closed, without putting session data in a URL.
const tabSeats=new Map<string,Session>();
export function saveSession(s:Session){
 const k=key(s.code,s.role);
 try{localStorage.setItem(k,JSON.stringify(s));tabSeats.delete(k)}
 catch{tabSeats.set(k,s)}
}
export function getSession(code:string,role:Session['role']):Session|null{
 const k=key(code,role);
 const fallback=tabSeats.get(k);
 if(fallback)return fallback;
 try{
   const raw=localStorage.getItem(k);
   if(!raw)return null;
   const s=JSON.parse(raw) as Session;
   return s.code===code&&s.role===role&&typeof s.token==='string'&&typeof s.id==='string'?s:null;
 }catch{return null}
}
export function clearSession(s:Session){
 // A delayed close event must not remove a newer seat saved by a different tab.
 if(getSession(s.code,s.role)?.id!==s.id)return;
 const k=key(s.code,s.role);
 if(tabSeats.delete(k))return;
 try{localStorage.removeItem(k)}catch{/* storage unavailable */}
}
function apiBase(){const configured=import.meta.env.VITE_API_URL?.trim();if(configured)return configured.replace(/\/$/,'');if(import.meta.env.DEV)return 'http://localhost:8787';throw new Error('Backend URL not configured. Set VITE_API_URL.');}
async function request(path:string,body:unknown):Promise<Session>{
 const url=apiBase()+path;
 const controller=new AbortController();
 // Keep a stalled form usable. Retrying a POST automatically can create a second room.
 const timeout=setTimeout(()=>controller.abort(),15_000);
 try{
   const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
   const data=await r.json().catch(()=>null);
   if(controller.signal.aborted)throw new Error('Request timed out');
   if(r.status===429)throw new Error('Rate exceeded');
   if(!r.ok)throw new Error(String(data?.message||data?.error||'Service temporarily unavailable'));
   const s=data as Session;
   if(!s||typeof s.token!=='string'||typeof s.code!=='string'||!isRoomCode(s.code)||typeof s.id!=='string'||!['host','player'].includes(s.role))throw new Error('Invalid server response');
   return s;
 }catch(error){
   if(controller.signal.aborted)throw new Error('Request timed out');
   if(error instanceof TypeError)throw new Error('Connection lost');
   throw error;
 }finally{clearTimeout(timeout)}
}
export function createRoom(language:Language,gameId="tile-kingdom"){return request('/api/rooms',{language,gameId});}
export function joinRoom(code:string,nickname:string,color?:string){return request('/api/rooms/'+encodeURIComponent(code)+'/join',{nickname,color});}
export function websocketUrl(code:string){const url=new URL(apiBase()+'/api/rooms/'+encodeURIComponent(code)+'/ws');url.protocol=url.protocol==='https:'?'wss:':'ws:';return url.toString();}

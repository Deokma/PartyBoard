import {hex as playerColorHex} from '../../../packages/ui/src/index';
import { DurableObject } from "cloudflare:workers";
import { usageDashboard, type UsageEnv } from "./usage";
import { DEFAULT_GAME_ID, getGame, requireGame } from "../../../packages/core/src/index";
import { MAX_PLAYERS, PLAYER_COLORS, isPlayerColor, parseClientMessage, resolveDungeonHeroes, isDungeonHero, type DungeonHero, type Role, type RoomState, type RoomSettings } from "../../../packages/protocol/src/index";
type RoomStatus = "LOBBY" | "IN_GAME" | "FINISHED" | "CLOSED";
type Settings = RoomSettings;
type Session = { id: string; hash: string; role: Role; nickname: string; color: string; ready: boolean; connected: boolean; seen: string[]; revoked?: boolean; disconnectedAt?: number | null; dungeonHero?: DungeonHero };
type StoredRoom = {
  code: string; createdAt: number; lastActivity: number; status: RoomStatus; revision: number;
  host: Session; players: Session[]; settings: Settings; gameId: string; game: unknown | null;
  paused: boolean; deadline: number | null; pausedRemaining: number | null; deadlineReason: "timer" | "disconnect" | null;
};
type RateKind = "create" | "join" | "ws";
// ws is optional for rate buckets persisted by older workers.
type RateState = {window: number; create: number; join: number; ws?: number};
const RATE_WINDOW=60000, RATE_CREATE=20, RATE_JOIN=60, RATE_WS=60;
const CONNECTION_KEY_HEADER="X-PartyBoard-Connection-Key";
type SocketData = { sessionId: string | null; openedAt: number; windowAt: number; count: number; connectionKey?: string };
export interface Env extends UsageEnv { ROOMS: DurableObjectNamespace<Room>; ALLOWED_ORIGINS?: string }
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_JSON = 4096, MAX_SOCKETS = 16, MAX_PENDING_PER_IP = 6, MAX_MESSAGES = 40, WINDOW_MS = 10000;
const LOBBY_TTL = 2 * 60 * 60 * 1000, GAME_TTL = 24 * 60 * 60 * 1000;
const AUTH_TIMEOUT = 15000, DISCONNECT_TIMEOUT = 90000, LOBBY_SESSION_TTL = 15 * 60 * 1000;

const initialSettings: Settings = { short:false, timerSeconds:0, assistance:true, simplified:false };
class ClientError extends Error { constructor(public status: number, message: string) { super(message); } }
const json = (body: unknown, status=200) => Response.json(body, { status, headers:{"Cache-Control":"no-store"} });
const fail = (status: number, message: string): never => { throw new ClientError(status,message); };
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fail(400,"Expected an object");
  return value as Record<string,unknown>;
}
function randomToken(bytes=32): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), n=>n.toString(16).padStart(2,"0")).join("");
}
async function hash(token:string): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,"0")).join("");
}
function code(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(4)),x=>CODE_ALPHABET[x & 31]).join("");
}
function validCode(value:string): boolean { return /^[A-HJ-NP-Z2-9]{4}$/.test(value); }
async function readJson(request:Request):Promise<Record<string,unknown>> {
  const size=Number(request.headers.get("content-length")||"0");
  if(size>MAX_JSON) return fail(413,"Request too large");
  const stream=request.body?.getReader();
  if(!stream) return {};
  const decoder=new TextDecoder();
  let total=0, text="";
  try {
    for(;;) {
      const chunk=await stream.read();
      if(chunk.done) break;
      total+=chunk.value.byteLength;
      if(total>MAX_JSON) { await stream.cancel(); return fail(413,"Request too large"); }
      text+=decoder.decode(chunk.value,{stream:true});
    }
    text+=decoder.decode();
    try { return text ? object(JSON.parse(text)) : {}; } catch { return fail(400,"Invalid JSON"); }
  } finally {stream.releaseLock();}
}
async function newSession(role:Role,nickname:string,color:string) {
  const token=randomToken();
  const session:Session={id:randomToken(12),hash:await hash(token),role,nickname,color,ready:false,connected:false,seen:[],disconnectedAt:Date.now()};
  return {session,token};
}
function allowedOrigin(origin:string|null,env:Env,request:Request):boolean {
  if(!origin) return false;
  const configured=(env.ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean);
  if(configured.includes(origin)) return true;
  try {
    const u=new URL(origin), server=new URL(request.url);
    return ["localhost","127.0.0.1"].includes(server.hostname) &&
      ["localhost","127.0.0.1"].includes(u.hostname) && u.protocol==="http:" && ["5173","4173","8787"].includes(u.port);
  } catch { return false; }
}
function cors(response:Response,origin:string|null):Response {
  if(!origin || response.status===101) return response;
  const headers=new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin",origin);
  headers.set("Access-Control-Allow-Methods","POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers","Content-Type");
  headers.set("Vary","Origin");
  return new Response(response.body,{status:response.status,headers});
}
function errorResponse(e:unknown):Response {
  if(e instanceof ClientError) return json({error:e.message},e.status);
  console.error("Room request failed", e instanceof Error ? e.name : "unknown");
  return json({error:"Service temporarily unavailable"},503);
}
async function connectionKey(request:Request):Promise<string> {
  // Cloudflare sets CF-Connecting-IP at its trusted edge. Do not use a client-supplied forwarding header.
  return hash(request.headers.get("CF-Connecting-IP")||"local");
}
async function checkRate(key:string,env:Env,kind:RateKind):Promise<boolean> {
  const stub=env.ROOMS.get(env.ROOMS.idFromName("rate:"+key));
  const response=await stub.fetch(new Request("https://room.internal/rate",{method:"POST",body:JSON.stringify({kind})}));
  if(response.status===429)return false;
  if(!response.ok)throw Error("Rate control unavailable");
  return true;
}
export default {
  async fetch(request:Request,env:Env):Promise<Response> {
    const url=new URL(request.url), origin=request.headers.get("Origin");
    if(url.pathname==="/admin/usage") return usageDashboard(request,env);
    if(origin && !allowedOrigin(origin,env,request)) return json({error:"Origin not allowed"},403);
    if(request.method==="OPTIONS") return origin ? cors(new Response(null,{status:204}),origin):json({error:"Origin required"},403);
    try {
      if(url.pathname==="/api/rooms" && request.method==="POST") {
        const input=await readJson(request);
        const gameId=input.gameId===undefined?DEFAULT_GAME_ID:input.gameId;
        if(typeof gameId!=="string"||!getGame(gameId))return cors(json({error:"Unknown game"},400),origin);
        if(!await checkRate(await connectionKey(request),env,"create"))return cors(json({error:"Room creation rate exceeded"},429),origin);
        for(let i=0;i<8;i++) {
          const roomCode=code(), stub=env.ROOMS.get(env.ROOMS.idFromName(roomCode));
          const response=await stub.fetch(new Request("https://room.internal/create",{method:"POST",body:JSON.stringify({code:roomCode,gameId})}));
          if(response.status!==409) return cors(response,origin);
        }
        return cors(json({error:"Unable to reserve a room code"},503),origin);
      }
      const match=/^\/api\/rooms\/([^/]+)\/(join|ws)$/.exec(url.pathname);
      if(!match) return cors(json({error:"Not found"},404),origin);
      const roomCode=match[1].toUpperCase();
      if(!validCode(roomCode)) return cors(json({error:"Invalid room code"},400),origin);
      const stub=env.ROOMS.get(env.ROOMS.idFromName(roomCode));
      if(match[2]==="join" && request.method==="POST") {
        const input=await readJson(request);
        if(!await checkRate(await connectionKey(request),env,"join"))return cors(json({error:"Join rate exceeded"},429),origin);
        return cors(await stub.fetch(new Request("https://room.internal/join",{method:"POST",body:JSON.stringify(input)})),origin);
      }
      if(match[2]==="ws" && request.method==="GET" && request.headers.get("Upgrade")?.toLowerCase()==="websocket") {
        if(!allowedOrigin(origin,env,request)) return json({error:"Origin not allowed"},403);
        const key=await connectionKey(request);
        // Use the existing per-IP bucket across rooms; arbitrary room codes cannot bypass the ceiling.
        if(!await checkRate(key,env,"ws"))return json({error:"Connection rate exceeded"},429);
        // Forward only the server-derived key, never a caller-provided value.
        const headers=new Headers(request.headers);
        headers.set(CONNECTION_KEY_HEADER,key);
        return await stub.fetch(new Request("https://room.internal/ws",{method:"GET",headers}));
      }
      return cors(json({error:"Method not allowed"},405),origin);
    } catch(e) { return cors(errorResponse(e),origin); }
  }
} satisfies ExportedHandler<Env>;
export class Room extends DurableObject<Env> {
  private queue: Promise<void>=Promise.resolve();
  private serialize<T>(task:()=>Promise<T>):Promise<T> {
    const next=this.queue.then(task,task);
    this.queue=next.then(()=>undefined,()=>undefined);
    return next;
  }
  private async read():Promise<StoredRoom|undefined> {
    const room=await this.ctx.storage.get<StoredRoom>("room");
    if(room && !room.gameId)room.gameId=DEFAULT_GAME_ID;
    if(room?.gameId==="loot-betrayal")room.players=resolveDungeonHeroes(room.players);
    return room;
  }
  private sessions(room:StoredRoom):Session[] { return [room.host,...room.players]; }
  private publicState(room:StoredRoom,viewer?:string): RoomState & {gameId:string} {
    return {code:room.code,status:room.status,revision:room.revision,gameId:room.gameId,players:room.players.map(({id,nickname,color,ready,connected,dungeonHero})=>({id,nickname,color,ready,connected,...(room.gameId==="loot-betrayal"?{dungeonHero}:{})})),
      settings:room.settings,game:room.game!==null ? requireGame(room.gameId).view(room.game,viewer) : null,paused:room.paused,deadline:room.deadline,serverTime:Date.now()};
  }
  private send(socket:WebSocket,data:unknown):void {try {socket.send(JSON.stringify(data));} catch {/* socket is closing */}}
  private state(socket:WebSocket,room:StoredRoom):void {this.send(socket,{v:1,type:"STATE",state:this.publicState(room,(socket.deserializeAttachment() as SocketData|null)?.sessionId??undefined)});}
  private broadcast(room:StoredRoom):void {
    const ids=new Set(this.sessions(room).filter(s=>!s.revoked).map(s=>s.id));
    for(const ws of this.ctx.getWebSockets()) {
      const attachment=ws.deserializeAttachment() as SocketData|null;
      if(ws.readyState===1 && attachment?.sessionId && ids.has(attachment.sessionId)) {try{this.state(ws,room);}catch{/* closing */}}
    }
  }
  private expiry(room:StoredRoom):number {return room.lastActivity+(room.status==="LOBBY"?LOBBY_TTL:GAME_TTL);}
  private async schedule(room:StoredRoom):Promise<void> {
    let time=room.status==="CLOSED" ? Date.now()+1 : Math.min(this.expiry(room),room.deadline??Number.POSITIVE_INFINITY);
    if(room.status==="LOBBY")for(const player of room.players){
      if(!player.connected && player.disconnectedAt!=null)time=Math.min(time,player.disconnectedAt+LOBBY_SESSION_TTL);
    }
    for(const ws of this.ctx.getWebSockets()) {
      const a=ws.deserializeAttachment() as SocketData|null;
      if(a&&!a.sessionId && ws.readyState===1) time=Math.min(time,a.openedAt+AUTH_TIMEOUT);
    }
    // A single alarm serves turn deadlines, pending authentication and expiry.
    const desired=Math.max(Date.now()+1,time), current=await this.ctx.storage.getAlarm();
    if(current===null || Math.abs(current-desired)>1000 || current<Date.now()) await this.ctx.storage.setAlarm(desired);
  }
  private async save(room:StoredRoom,notify=true,touch=true):Promise<void> {
    room.revision++;
    if(touch)room.lastActivity=Date.now();
    await this.ctx.storage.put("room",room);
    await this.schedule(room);
    if(notify)this.broadcast(room);
  }
  private activePlayer(room:StoredRoom):Session|undefined {
    if(!room.game) return undefined;
    const id=requireGame(room.gameId).turn(room.game).player;
    return room.players.find(p=>p.id===id);
  }
  private setDeadline(room:StoredRoom,reset:boolean):void {
    if(room.status!=="IN_GAME" || !room.game) {room.deadline=null;room.deadlineReason=null;return;}
    // Keep the reason alongside pausedRemaining so reconnects cannot reset the clock.
    if(room.paused) {room.deadline=null;return;}
    // Revoked seats cannot act. Do not schedule automatic turns when none remain.
    if(room.players.every(p=>p.revoked)) {room.deadline=null;room.deadlineReason=null;return;}
    // In a simultaneous draft with a configured clock, a revoked seat is
    // handled at the shared deadline, never by replacing the round's clock.
    const sharedTimer=room.settings.timerSeconds>0&&Boolean(requireGame(room.gameId).automaticRound);
    if(this.activePlayer(room)?.revoked&&!sharedTimer){room.deadline=Date.now()+1;room.deadlineReason="disconnect";return;}
    if(room.settings.timerSeconds>0) {
      if(reset||room.deadline===null||room.deadlineReason!=="timer") room.deadline=Date.now()+room.settings.timerSeconds*1000;
      room.deadlineReason="timer";
      return;
    }
    if(this.activePlayer(room)?.connected===false) {
      if(reset||room.deadline===null||room.deadlineReason!=="disconnect") room.deadline=Date.now()+DISCONNECT_TIMEOUT;
      room.deadlineReason="disconnect";
    } else {room.deadline=null;room.deadlineReason=null;}
  }
  async fetch(request:Request):Promise<Response> {
    return this.serialize(async()=>{
      try {
        const path=new URL(request.url).pathname;
        if(path==="/rate" && request.method==="POST"){
          const {kind}=await readJson(request);
          if(kind!=="create"&&kind!=="join"&&kind!=="ws")return fail(400,"Invalid rate operation");
          const now=Date.now(),window=Math.floor(now/RATE_WINDOW)*RATE_WINDOW;
          let state=await this.ctx.storage.get<RateState>("rate");
          if(!state||state.window!==window) state={window,create:0,join:0,ws:0};
          const limit=kind==="create"?RATE_CREATE:kind==="join"?RATE_JOIN:RATE_WS;
          if((state[kind]??0)>=limit)return json({error:"Rate exceeded"},429);
          state[kind]=(state[kind]??0)+1;
          await this.ctx.storage.put("rate",state);
          if(await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(window+2*RATE_WINDOW);
          return json({ok:true});
        }
        let room=await this.read();
        if(path==="/create" && request.method==="POST") {
          if(room) return json({error:"Code collision"},409);
          const input=await readJson(request);
          if(typeof input.code!=="string"||!validCode(input.code)) return fail(400,"Invalid room code");
          const gameId=input.gameId===undefined?DEFAULT_GAME_ID:input.gameId;
          if(typeof gameId!=="string"||!getGame(gameId))return fail(400,"Unknown game");
          const {session,token}=await newSession("host","Host","");
          room={code:input.code,createdAt:Date.now(),lastActivity:Date.now(),status:"LOBBY",revision:0,host:session,players:[],settings:{...initialSettings},gameId,game:null,paused:false,deadline:null,pausedRemaining:null,deadlineReason:null};
          await this.save(room,false);
          return json({code:room.code,id:session.id,role:session.role,token},201);
        }
        if(!room || room.status==="CLOSED") return json({error:"Room not found"},404);
        if(path==="/join" && request.method==="POST") {
          if(room.status!=="LOBBY") return fail(409,"The game has already started");
          if(room.players.length>=MAX_PLAYERS) return fail(409,"Room is full");
          const input=await readJson(request);
          const nickname=typeof input.nickname==="string" ? input.nickname.normalize("NFC").trim() : "";
          // ZWJ joins emoji such as 👩‍💻 and 🏳️‍🌈; keep it in the displayed name.
          const visibleNickname=nickname.replace(/\u200D/g,"");
          if(!visibleNickname.trim()||nickname.length>24||/[\p{C}<>]/u.test(visibleNickname)) return fail(400,"Invalid nickname");
          const color=input.color===undefined?PLAYER_COLORS.find(c=>!room.players.some(p=>playerColorHex(p.color)===playerColorHex(c))):typeof input.color==="string"?input.color.toLowerCase():undefined;
          if(!color||(!isPlayerColor(color)&&!/^#[0-9a-f]{6}$/.test(color))) return fail(400,"Invalid color");
          if(room.players.some(p=>playerColorHex(p.color)===playerColorHex(color))) return fail(409,"Color already in use");
          if(room.players.some(p=>p.nickname.toLowerCase()===nickname.toLowerCase())) return fail(409,"Nickname already in use");
          const {session,token}=await newSession("player",nickname,color);
          room.players.push(session);
          if(room.gameId==="loot-betrayal")room.players=resolveDungeonHeroes(room.players);
          await this.save(room);
          return json({code:room.code,id:session.id,role:session.role,token},201);
        }
        if(path==="/ws" && request.headers.get("Upgrade")?.toLowerCase()==="websocket") {
          const sockets=this.ctx.getWebSockets().filter(ws=>ws.readyState===1);
          if(sockets.length>=MAX_SOCKETS) return fail(429,"Too many connections");
          const key=request.headers.get(CONNECTION_KEY_HEADER);
          if(!key||!/^[a-f0-9]{64}$/.test(key))return fail(403,"Connection context required");
          const pending=sockets.filter(ws=>{
            const a=ws.deserializeAttachment() as SocketData|null;
            return a&&!a.sessionId&&a.connectionKey===key;
          });
          if(pending.length>=MAX_PENDING_PER_IP)return fail(429,"Too many pending connections");
          const pair=new WebSocketPair();
          this.ctx.acceptWebSocket(pair[1]);
          pair[1].serializeAttachment({sessionId:null,openedAt:Date.now(),windowAt:Date.now(),count:0,connectionKey:key} satisfies SocketData);
          await this.schedule(room);
          return new Response(null,{status:101,webSocket:pair[0]});
        }
        return json({error:"Not found"},404);
      } catch(e){ return errorResponse(e); }
    });
  }
  async webSocketMessage(socket:WebSocket,message:string|ArrayBuffer):Promise<void> {
    return this.serialize(async()=>{
      let actionId:string|undefined;
      try {
        const a=socket.deserializeAttachment() as SocketData|null;
        if(!a) {socket.close(1008,"No connection context");return;}
        if(Date.now()-a.windowAt>=WINDOW_MS) {a.windowAt=Date.now();a.count=0;}
        a.count++;
        socket.serializeAttachment(a);
        if(a.count>MAX_MESSAGES) {socket.close(1008,"Rate limit");return;}
        if(typeof message!=="string"||new TextEncoder().encode(message).byteLength>MAX_JSON) {socket.close(1009,"Message too large");return;}
        let msg:ReturnType<typeof parseClientMessage>;
        try {
          const parsed:unknown=JSON.parse(message);
          const raw=object(parsed);
          if(typeof raw.id==="string"&&raw.id.length<=96)actionId=raw.id;
          msg=parseClientMessage(parsed);
        } catch(e) {return fail(400,e instanceof Error?e.message.slice(0,200):"Invalid JSON message");}
        const room=await this.read();
        if(!room||room.status==="CLOSED") {socket.close(1008,"Room closed");return;}
        if(!a.sessionId) {
          if(Date.now()-a.openedAt>AUTH_TIMEOUT || msg.type!=="AUTH" || typeof msg.token!=="string" || !/^[a-f0-9]{64}$/.test(msg.token)) {socket.close(1008,"Authentication required");return;}
          const digest=await hash(msg.token);
          const session=this.sessions(room).find(s=>!s.revoked&&s.hash===digest);
          if(!session){socket.close(1008,"Invalid session");return;}
          a.sessionId=session.id;socket.serializeAttachment(a);
          for(const old of this.ctx.getWebSockets()) {
            if(old!==socket && (old.deserializeAttachment() as SocketData|null)?.sessionId===session.id) {
              old.serializeAttachment({...a,sessionId:null});
              try{old.close(1000,"Reconnected");}catch{/* ignored */}
            }
          }
          if(!session.connected){session.connected=true;session.disconnectedAt=null;this.setDeadline(room,false);await this.save(room);}
          else this.state(socket,room);
          return;
        }
        const session=this.sessions(room).find(s=>!s.revoked&&s.id===a.sessionId);
        if(!session){socket.close(1008,"Session revoked");return;}
        if(msg.type==="ACTION"&&msg.action.type==="REQUEST_STATE"){this.state(socket,room);return;}
        if(msg.type!=="ACTION") return fail(400,"Expected action");
        if(typeof msg.id!=="string"||!/^[A-Za-z0-9_.:-]{1,100}$/.test(msg.id)) return fail(400,"Invalid action ID");
        actionId=msg.id;
        if(session.seen.includes(actionId)){this.state(socket,room);return;}
        const action=object(msg.action);
        // Simultaneous draft choices commute only inside the same authenticated match/era/round.
        // The engine independently rejects cards not in the player's own hand and duplicate choices.
        if(msg.revision!==room.revision && !(msg.revision<room.revision&&room.status==="IN_GAME"&&room.game&&session.role==="player"&&requireGame(room.gameId).acceptsConcurrent?.(room.game,action))) return fail(409,"State changed; try again");
        await this.action(room,session,action);
        session.seen.push(actionId); if(session.seen.length>128)session.seen.shift();
        await this.save(room);
      } catch(e) {
        this.send(socket,{v:1,type:"ERROR",message:e instanceof ClientError ? e.message : "Action rejected",id:actionId});
        if(!(e instanceof ClientError))console.error("Unexpected action error");
      }
    });
  }
  private closeSessionSockets(id:string):void {
    for(const ws of this.ctx.getWebSockets()){
      const a=ws.deserializeAttachment() as SocketData|null;
      if(a?.sessionId===id){ws.serializeAttachment({...a,sessionId:null});try{ws.close(1008,"Session revoked");}catch{/* ignored */}}
    }
  }
  private async action(room:StoredRoom,session:Session,action:Record<string,unknown>):Promise<void> {
    const type=action.type;
    const host=()=>{if(session.role!=="host")fail(403,"Host permission required");};
    const lobby=()=>{if(room.status!=="LOBBY")fail(409,"Lobby required");};
    switch(type) {
      case "SETTINGS": {
        host();lobby();
        const value=action.settings===undefined?action:object(action.settings);
        const s={...room.settings};
        if(value.short!==undefined){if(typeof value.short!=="boolean")return fail(400,"Invalid short setting");s.short=value.short;}
        if(value.assistance!==undefined){if(typeof value.assistance!=="boolean")return fail(400,"Invalid assistance setting");s.assistance=value.assistance;}
        if(value.simplified!==undefined){if(typeof value.simplified!=="boolean")return fail(400,"Invalid simplified setting");s.simplified=value.simplified;}
        for(const key of ["inns","traders"] as const)if(value[key]!==undefined){
          if(room.gameId!=="tile-kingdom"||typeof value[key]!=="boolean")return fail(400,"Invalid expansion setting");
          s[key]=value[key];
        }
        if(value.timerSeconds!==undefined){
          if(typeof value.timerSeconds!=="number"||!Number.isInteger(value.timerSeconds)||value.timerSeconds<0||value.timerSeconds>600||(value.timerSeconds>0&&value.timerSeconds<10)) return fail(400,"Invalid timer");
          s.timerSeconds=value.timerSeconds;
        }
        room.settings=s;return;
      }
      case "TILE_COLOR": {
        lobby();if(session.role!=="player")return fail(403,"Player permission required");
        if(room.gameId!=="tile-kingdom")return fail(409,"Color selection is only available in Tile Kingdoms");
        const color=action.color;if(!isPlayerColor(color))return fail(400,"Invalid color");
        if(room.players.some(p=>p.id!==session.id&&playerColorHex(p.color)===playerColorHex(color)))return fail(409,"Color already in use");
        if(session.color!==color){session.color=color;session.ready=false;}return;
      }
      case "DUNGEON_HERO": {
        lobby();if(session.role!=="player")return fail(403,"Player permission required");
        if(room.gameId!=="loot-betrayal")return fail(409,"Hero portraits are only available in Loot & Betrayal");
        if(!isDungeonHero(action.hero))return fail(400,"Invalid hero portrait");
        if(room.players.some(p=>p.id!==session.id&&p.dungeonHero===action.hero))return fail(409,"Hero portrait already in use");
        if(session.dungeonHero!==action.hero){session.dungeonHero=action.hero;session.ready=false;}return;
      }
      case "READY": {
        lobby();if(session.role!=="player")return fail(403,"Player permission required");
        if(action.ready!==undefined&&typeof action.ready!=="boolean")return fail(400,"Invalid ready status");
        session.ready=action.ready!==false;return;
      }
      case "KICK": {
        host();
        const player=room.players.find(p=>p.id===action.playerId&&!p.revoked);
        if(!player)return fail(404,"Player not found");
        if(room.status==="LOBBY")room.players=room.players.filter(p=>p.id!==player.id);
        else {player.revoked=true;player.hash="";player.connected=false;this.setDeadline(room,false);}
        this.closeSessionSockets(player.id);return;
      }
      case "START_GAME": {
        host();lobby();
        if(room.players.length<2||room.players.length>MAX_PLAYERS) return fail(409,"Two to eight players required");
        if(room.players.some(p=>!p.connected))return fail(409,"Wait for all players to connect");
        room.game=requireGame(room.gameId).create(room.players.map(p=>p.id),room.settings);
        room.status="IN_GAME";room.paused=false;this.setDeadline(room,true);return;
      }
      case "PAUSE": {
        host(); if(room.status!=="IN_GAME"||room.paused)return fail(409,"Game is not running");
        room.pausedRemaining=room.deadline===null?null:Math.max(1,room.deadline-Date.now());
        room.paused=true;room.deadline=null; return;
      }
      case "RESUME": {
        host(); if(room.status!=="IN_GAME"||!room.paused)return fail(409,"Game is not paused");
        room.paused=false;
        if(room.pausedRemaining!==null)room.deadline=Date.now()+room.pausedRemaining;
        room.pausedRemaining=null;this.setDeadline(room,false);return;
      }
      case "RESET": {
        host(); if(room.status!=="FINISHED"&&room.status!=="IN_GAME")return fail(409,"No game to reset");
        room.status="LOBBY";room.game=null;room.paused=false;room.deadline=null;room.pausedRemaining=null;room.deadlineReason=null;
        room.players=room.players.filter(p=>!p.revoked);
        for(const p of room.players)p.ready=false;
        return;
      }
      case "LEAVE": {
        if(session.role==="host") {
          room.status="CLOSED";room.deadline=null;
          for(const s of this.sessions(room))this.closeSessionSockets(s.id);
          return;
        }
        if(room.status==="LOBBY")room.players=room.players.filter(p=>p.id!==session.id);
        // Keep active-game identity to avoid changing turn order. Reconnection is allowed.
        else {session.connected=false;session.disconnectedAt=Date.now();this.setDeadline(room,false);}
        this.closeSessionSockets(session.id);return;
      }
      default: break;
    }
    if(session.role!=="player")return fail(403,"Player permission required");
    if(room.status!=="IN_GAME"||room.paused||!room.game)return fail(409,"Game is not running");
    if(room.gameId==="loot-betrayal"&&type==="DUNGEON_GEAR_OFFER"&&!room.players.some(p=>p.id===action.target&&!p.revoked))return fail(409,"Gear recipient unavailable");
    const adapter=requireGame(room.gameId);
    const previousTurn=adapter.turn(room.game);const previous=previousTurn.player;
    try{room.game=adapter.apply(room.game,session.id,action);}catch(e){return fail(409,e instanceof Error?e.message.slice(0,200):"Illegal move");}
    const turn=adapter.turn(room.game);
    if(turn.finished){room.status="FINISHED";room.paused=false;}
    const changedRound=Boolean(adapter.acceptsConcurrent&&!adapter.acceptsConcurrent(room.game,action));
    const reset=adapter.automaticRound&&room.settings.timerSeconds>0
      ?changedRound||previousTurn.turnKey!==turn.turnKey
      :previous!==turn.player||previousTurn.turnKey!==turn.turnKey||changedRound;
    this.setDeadline(room,reset);
  }
  async webSocketClose(socket:WebSocket):Promise<void> {
    return this.serialize(async()=>{
      const a=socket.deserializeAttachment() as SocketData|null;
      if(!a?.sessionId)return;
      const room=await this.read();
      if(!room)return;
      const session=this.sessions(room).find(s=>s.id===a.sessionId);
      if(!session||!session.connected)return;
      if(this.ctx.getWebSockets().some(ws=>ws!==socket&&(ws.deserializeAttachment() as SocketData|null)?.sessionId===session.id))return;
      session.connected=false;
      session.disconnectedAt=Date.now();
      this.setDeadline(room,false);
      await this.save(room);
    });
  }
  async webSocketError(socket:WebSocket):Promise<void>{try{socket.close(1011,"Connection error");}catch{/* ignored */}await this.webSocketClose(socket);}
  async alarm():Promise<void> {
    return this.serialize(async()=>{
      const room=await this.read();
      if(!room){
        const rate=await this.ctx.storage.get<RateState>("rate");
        if(rate&&Date.now()<rate.window+2*RATE_WINDOW)await this.ctx.storage.setAlarm(rate.window+2*RATE_WINDOW);
        else {await this.ctx.storage.delete("rate");await this.ctx.storage.deleteAlarm();}
        return;
      }
      const now=Date.now();
      for(const ws of this.ctx.getWebSockets()){
        const a=ws.deserializeAttachment() as SocketData|null;
        if(a&&!a.sessionId&&ws.readyState===1&&now-a.openedAt>=AUTH_TIMEOUT){try{ws.close(1008,"Authentication timeout");}catch{/* ignored */}}
      }
      if(room.status==="CLOSED"||now>=this.expiry(room)){
        for(const ws of this.ctx.getWebSockets()){try{ws.close(1000,"Room expired");}catch{/* ignored */}}
        await this.ctx.storage.deleteAll();
        await this.ctx.storage.deleteAlarm();
        return;
      }
      if(room.status==="LOBBY"){
        const expired=room.players.filter(p=>!p.connected&&p.disconnectedAt!=null&&now-p.disconnectedAt>=LOBBY_SESSION_TTL);
        if(expired.length){
          for(const p of expired)this.closeSessionSockets(p.id);
          room.players=room.players.filter(p=>!expired.includes(p));
          await this.save(room);
          return;
        }
      }
      // Recover already persisted all-revoked rooms from older worker versions.
      if(room.status==="IN_GAME"&&room.players.every(p=>p.revoked)&&room.deadline!==null){
        this.setDeadline(room,false);
        await this.save(room,true,false);
        return;
      }
      if(room.status==="IN_GAME"&&room.game&&!room.paused&&room.deadline!==null&&now>=room.deadline){
        // Resolve a stalled turn via the same engine as interactive play.
        const adapter=requireGame(room.gameId);
        room.game=room.deadlineReason==="timer"&&adapter.automaticRound
          ?adapter.automaticRound(room.game)
          :adapter.automaticTurn(room.game);
        if(adapter.turn(room.game).finished)room.status="FINISHED";
        this.setDeadline(room,true);
        // An automatic turn is not player activity and must not extend room expiry.
        await this.save(room,true,false);
      }else await this.schedule(room);
    });
  }
}

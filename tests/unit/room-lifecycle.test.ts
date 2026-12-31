import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Action, Session, DungeonHero } from "../../packages/protocol/src/index";

// Exercise the real Room actor, protocol and game adapters against in-memory
// Durable Object storage and sockets. Cloudflare removes a due alarm on delivery.
vi.mock("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(public ctx: unknown, public env: unknown) {}
  }
}));

import worker, { Room, type Env } from "../../apps/server/src/index";
import {publicGame,type State as DungeonState,type Card} from "../../packages/games/loot-betrayal/src/index";
import { requireGame } from "../../packages/core/src/index";

const START = Date.UTC(2026, 0, 1);
const DAY = 24 * 60 * 60 * 1000;

type RoomSnapshot = {
  players: {id:string; revoked?:boolean; dungeonHero?:DungeonHero; ready:boolean; color:string}[];
  status: string;
  revision: number;
  lastActivity: number;
  gameId: string;
  game: unknown;
  deadline: number | null;
  deadlineReason: string | null;
  pausedRemaining: number | null;
  paused: boolean;
};

class MemoryStorage {
  private values = new Map<string, unknown>();
  alarm: number | null = null;
  async get<T>(key: string): Promise<T | undefined> {
    return structuredClone(this.values.get(key)) as T | undefined;
  }
  async put(key: string, value: unknown) {
    this.values.set(key, structuredClone(value));
  }
  async delete(key: string) { return this.values.delete(key); }
  async deleteAll() { this.values.clear(); }
  async getAlarm() { return this.alarm; }
  async setAlarm(time: number) { this.alarm = time; }
  async deleteAlarm() { this.alarm = null; }
}

class TestSocket {
  readyState = 1;
  lastMessage: { type: string; message?: string; state?: {players:RoomSnapshot['players'];game?:unknown} } | null = null;
  private attachment: unknown = {
    sessionId: null, openedAt: Date.now(), windowAt: Date.now(), count: 0
  };

  deserializeAttachment() { return structuredClone(this.attachment); }
  serializeAttachment(value: unknown) { this.attachment = structuredClone(value); }
  send(value: string) { this.lastMessage = JSON.parse(value); }
  close() { this.readyState = 3; }
  asWebSocket() { return this as unknown as WebSocket; }
}

async function setup(timerSeconds: number,start=true,count=2,gameId="loot-betrayal",autoColor=false) {
  const storage = new MemoryStorage();
  const sockets: TestSocket[] = [];
  const ctx = {
    storage,
    getWebSockets: () => sockets.filter(s => s.readyState === 1).map(s => s.asWebSocket())
  };
  const room = new Room(ctx as unknown as ConstructorParameters<typeof Room>[0], {} as Env);
  const snapshot = () => storage.get<RoomSnapshot>("room");
  let nextId = 0;
  async function post(path: string, input: unknown): Promise<Session> {
    const response = await room.fetch(new Request("https://room.internal/" + path, {
      method: "POST", body: JSON.stringify(input)
    }));
    expect(response.status).toBe(201);
    return await response.json() as Session;
  }
  async function connect(session: Session) {
    const socket = new TestSocket();
    sockets.push(socket);
    await room.webSocketMessage(socket.asWebSocket(), JSON.stringify({
      v: 1, type: "AUTH", token: session.token
    }));
    expect(socket.lastMessage?.type).toBe("STATE");
    return socket;
  }
  async function sendAction(socket: TestSocket, action: Action) {
    await room.webSocketMessage(socket.asWebSocket(), JSON.stringify({
      v: 1, type: "ACTION", id: "action-" + nextId++,
      revision: (await snapshot())!.revision, action
    }));
  }
  async function action(socket:TestSocket,value:Action){await sendAction(socket,value);expect(socket.lastMessage?.type).toBe("STATE");}
  async function disconnect(socket: TestSocket) {
    socket.close();
    await room.webSocketClose(socket.asWebSocket());
  }
  async function fireAlarm() {
    expect(storage.alarm).not.toBeNull();
    vi.setSystemTime(storage.alarm!);
    storage.alarm = null;
    await room.alarm();
  }
  const hostSession = await post("create", {code: "ABCD", gameId});
  const sessions:Session[]=[];
  for(const [i,color] of ["red","blue","green","yellow","purple","orange","pink","cyan"].slice(0,count).entries())sessions.push(await post("join",{nickname:i===0?"Alice":i===1?"Bob":"Player "+i,...(autoColor?{}:{color})}));
  const host = await connect(hostSession);
  const players:TestSocket[]=[];for(const session of sessions)players.push(await connect(session));
  await action(host, {type: "SETTINGS", settings: {timerSeconds}});
  if(start)await action(host, {type: "START_GAME"});
  return {room, storage, snapshot, host, players, sessions, connect, action, sendAction, disconnect, fireAlarm, sockets};
}

describe("Room lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers({toFake: ["Date"]});
    vi.setSystemTime(START);
  });
  afterEach(() => vi.useRealTimers());

  it("expires an abandoned Loot & Betrayal room despite continuous automatic turns", async () => {
    const game = await setup(60);
    await game.disconnect(game.host);
    for (const player of game.players) await game.disconnect(player);
    const abandoned = (await game.snapshot())!;
    expect(abandoned.status).toBe("IN_GAME");

    await game.fireAlarm();
    const advanced = (await game.snapshot())!;
    expect(advanced.revision).toBeGreaterThan(abandoned.revision);
    expect(advanced.lastActivity).toBe(abandoned.lastActivity);

    // Advance the actual sequence of scheduled alarms for a full day.
    let turns = 1;
    while (game.storage.alarm !== null && game.storage.alarm <= abandoned.lastActivity + DAY) {
      expect(++turns).toBeLessThanOrEqual(1441);
      await game.fireAlarm();
    }
    expect(await game.snapshot()).toBeUndefined();
    expect(game.storage.alarm).toBeNull();
  });

  it.each([0,60])("stops scheduling turns after the last seat is revoked (timer=%s)", async timer => {
    const game = await setup(timer);
    await game.action(game.host, {type:"KICK", playerId:game.sessions[0].id});
    expect((await game.snapshot())!.deadline).not.toBeNull();
    await game.action(game.host, {type:"KICK", playerId:game.sessions[1].id});
    const empty = (await game.snapshot())!;
    expect(empty.deadline).toBeNull();
    expect(empty.deadlineReason).toBeNull();
    expect(game.storage.alarm).toBe(empty.lastActivity + DAY);
    await game.fireAlarm();
    expect(await game.snapshot()).toBeUndefined();
    expect(game.storage.alarm).toBeNull();
  });

  it("recovers a persisted all-revoked room immediately without another auto-turn", async () => {
    const game = await setup(0);
    const stale = (await game.snapshot())!;
    for(const player of stale.players) player.revoked=true;
    stale.deadline=START+1;
    stale.deadlineReason="disconnect";
    await game.storage.put("room",stale);
    await game.storage.setAlarm(stale.deadline);
    await game.fireAlarm();
    const repaired=(await game.snapshot())!;
    expect(repaired.game).toEqual(stale.game);
    expect(repaired.deadline).toBeNull();
    expect(repaired.lastActivity).toBe(stale.lastActivity);
    expect(game.storage.alarm).toBe(START+DAY);
  });

  it("stops scheduling after revoking every player while paused and resuming", async () => {
    const game=await setup(60);
    await game.action(game.host,{type:"PAUSE"});
    for(const player of game.sessions) await game.action(game.host,{type:"KICK",playerId:player.id});
    await game.action(game.host,{type:"RESUME"});
    expect((await game.snapshot())!.deadline).toBeNull();
    expect(game.storage.alarm).toBe(START+DAY);
  });

  it("still extends room lifetime on genuine host actions", async () => {
    const game = await setup(60);
    vi.setSystemTime(START + 50_000);
    await game.action(game.host, {type: "PAUSE"});
    expect((await game.snapshot())!.lastActivity).toBe(START + 50_000);
    vi.setSystemTime(START + 70_000);
    await game.action(game.host, {type: "RESUME"});
    expect((await game.snapshot())!.lastActivity).toBe(START + 70_000);
  });

  it("preserves the ten-second remainder through phone disconnect and reconnect while paused", async () => {
    const game = await setup(60);
    vi.setSystemTime(START + 50_000);
    await game.action(game.host, {type: "PAUSE"});
    expect((await game.snapshot())!.pausedRemaining).toBe(10_000);
    vi.setSystemTime(START + 120_000);
    await game.disconnect(game.players[0]);
    vi.setSystemTime(START + 180_000);
    await game.connect(game.sessions[0]);
    vi.setSystemTime(START + 240_000);
    await game.action(game.host, {type: "RESUME"});
    const resumed = (await game.snapshot())!;
    expect(resumed.deadlineReason).toBe("timer");
    expect(resumed.deadline).toBe(Date.now() + 10_000);
    expect(game.storage.alarm).toBe(resumed.deadline);
  });

  it("preserves remaining disconnect grace for an untimed game while paused", async () => {
    const game = await setup(0);
    const initial = (await game.snapshot())!;
    const activeId = requireGame(initial.gameId).turn(initial.game).player;
    const active = game.sessions.findIndex(session => session.id === activeId);
    expect(active).toBeGreaterThanOrEqual(0);
    await game.disconnect(game.players[active]);
    expect((await game.snapshot())!.deadline).toBe(START + 90_000);
    vi.setSystemTime(START + 80_000);
    await game.action(game.host, {type: "PAUSE"});
    await game.disconnect(game.players[1 - active]);
    vi.setSystemTime(START + 200_000);
    await game.action(game.host, {type: "RESUME"});
    expect((await game.snapshot())!.deadlineReason).toBe("disconnect");
    expect((await game.snapshot())!.deadline).toBe(Date.now() + 10_000);
  });
});

describe("Room admission", () => {
  beforeEach(() => {
    vi.useFakeTimers({toFake:["Date"]});
    vi.setSystemTime(START);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function actor(sockets: TestSocket[] = []) {
    const storage=new MemoryStorage();
    const room=new Room({
      storage,
      getWebSockets:()=>sockets.filter(s=>s.readyState===1).map(s=>s.asWebSocket()),
      acceptWebSocket:(socket:TestSocket)=>sockets.push(socket)
    } as unknown as ConstructorParameters<typeof Room>[0],{} as Env);
    return {room,storage};
  }
  async function create(room:Room) {
    const response=await room.fetch(new Request("https://room.internal/create",{
      method:"POST",body:JSON.stringify({code:"ABCD",gameId:"loot-betrayal"})
    }));
    expect(response.status).toBe(201);
  }
  function join(room:Room,nickname:string,color:string) {
    return room.fetch(new Request("https://room.internal/join",{
      method:"POST",body:JSON.stringify({nickname,color})
    }));
  }
  it("accepts compound emoji names, preserves the ZWJ and rejects invisible/control-only names", async () => {
    const {room,storage}=actor();
    await create(room);
    expect((await join(room,"👩‍💻","red")).status).toBe(201);
    expect((await join(room,"🏳️‍🌈","blue")).status).toBe(201);
    for(const invalid of ["\u200D"," \u200D ","A\u202EB","A\u0000B","<name>"]) {
      expect((await join(room,invalid,"green")).status).toBe(400);
    }
    const saved=await storage.get<{players:{nickname:string}[]}>("room");
    expect(saved?.players.map(p=>p.nickname)).toEqual(["👩‍💻","🏳️‍🌈"]);
  });

  it("limits WebSocket upgrades before forwarding across rooms, isolates IPs and renews the window", async () => {
    const rateActors=new Map<string,ReturnType<typeof actor>>();
    const forwarded:Request[]=[];
    const env={ROOMS:{
      idFromName:(name:string)=>name,
      get:(name:string)=>({fetch:async(request:Request)=>{
        if(name.startsWith("rate:")) {
          if(!rateActors.has(name))rateActors.set(name,actor());
          return rateActors.get(name)!.room.fetch(request);
        }
        forwarded.push(request);
        return new Response(null,{status:204});
      }})
    }} as unknown as Env;
    const upgrade=(code="ABCD",ip="192.0.2.1")=>worker.fetch(new Request("http://localhost:8787/api/rooms/"+code+"/ws",{
      headers:{Origin:"http://localhost:5173",Upgrade:"websocket","CF-Connecting-IP":ip,"X-PartyBoard-Connection-Key":"forged"}
    }),env);
    for(let i=0;i<60;i++)expect((await upgrade()).status).toBe(204);
    expect((await upgrade()).status).toBe(429);
    expect(forwarded).toHaveLength(60);
    expect(forwarded[0].headers.get("X-PartyBoard-Connection-Key")).toMatch(/^[a-f0-9]{64}$/);
    expect((await upgrade("ABCD","192.0.2.2")).status).toBe(204);
    expect((await upgrade("ABCE")).status).toBe(429);
    vi.setSystemTime(START+60_000);
    expect((await upgrade()).status).toBe(204);
  });

  it("supports older rate buckets without a WebSocket counter", async () => {
    const {room,storage}=actor();
    await storage.put("rate",{window:START,create:5,join:9});
    const response=await room.fetch(new Request("https://room.internal/rate",{
      method:"POST",body:JSON.stringify({kind:"ws"})
    }));
    expect(response.status).toBe(200);
    expect(await storage.get("rate")).toEqual({window:START,create:5,join:9,ws:1});
  });

  it("reserves capacity for other IPs when one IP leaves handshakes unauthenticated", async () => {
    // Node's Response rejects HTTP 101, unlike Cloudflare. Substitute just the
    // upgrade status and pair for this integration test; the real actor runs.
    const NativeResponse=Response;
    vi.stubGlobal("Response",class extends NativeResponse {
      private upgrade:boolean;
      constructor(body:BodyInit|null,init?:ResponseInit) {
        const upgrade=init?.status===101;
        super(body,upgrade?{...init,status:200}:init);
        this.upgrade=upgrade;
      }
      get status(){return this.upgrade?101:super.status;}
    });
    vi.stubGlobal("WebSocketPair",class {
      0=new TestSocket();
      1=new TestSocket();
    });
    const sockets:TestSocket[]=[];
    const {room}=actor(sockets);
    await create(room);
    const upgrade=(key:string)=>room.fetch(new Request("https://room.internal/ws",{
      headers:{Upgrade:"websocket","X-PartyBoard-Connection-Key":key}
    }));
    for(let i=0;i<6;i++)expect((await upgrade("a".repeat(64))).status).toBe(101);
    expect((await upgrade("a".repeat(64))).status).toBe(429);
    expect(sockets).toHaveLength(6);
    expect((await upgrade("b".repeat(64))).status).toBe(101);
    // Closed handshakes release capacity; the limit is not a permanent ban.
    sockets[0].close();
    expect((await upgrade("a".repeat(64))).status).toBe(101);
  });
});

it('authoritatively selects unique hero portraits for eight seats, re-readies and reconnects',async()=>{
 const game=await setup(0,false,8);
 const heroes=(await game.snapshot())!.players.map(p=>p.dungeonHero);
 expect(new Set(heroes).size).toBe(8);expect(heroes.every(Boolean)).toBe(true);
 await game.action(game.players[0],{type:'READY',ready:true});
 await game.action(game.players[0],{type:'DUNGEON_HERO',hero:'pirate'});
 expect((await game.snapshot())!.players[0]).toMatchObject({dungeonHero:'pirate',ready:false});
 expect(game.host.lastMessage?.state?.players[0].dungeonHero).toBe('pirate');
 for(const [socket,hero] of [[game.players[1],'pirate'],[game.host,'druid'],[game.players[0],'invalid']] as const){
  await game.sendAction(socket,{type:'DUNGEON_HERO',hero} as Action);expect(socket.lastMessage?.type).toBe('ERROR');
 }
 expect((await game.snapshot())!.players[0].dungeonHero).toBe('pirate');
 await game.disconnect(game.players[0]);const restored=await game.connect(game.sessions[0]);
 expect(restored.lastMessage?.state?.players[0].dungeonHero).toBe('pirate');
 await game.action(game.host,{type:'START_GAME'});
 await game.sendAction(restored,{type:'DUNGEON_HERO',hero:'druid'});expect(restored.lastMessage?.type).toBe('ERROR');
 expect((await game.snapshot())!.players[0].dungeonHero).toBe('pirate');
});
it('allocates legacy missing and duplicate portraits without overwriting a valid reservation; stable on reconnect',async()=>{
 const game=await setup(0,false,8);const saved=(await game.snapshot())!;
 delete saved.players[0].dungeonHero;saved.players[1].dungeonHero='knight';saved.players[2].dungeonHero='knight';
 await game.storage.put('room',saved);
 await game.disconnect(game.players[0]);const restored=await game.connect(game.sessions[0]);
 const heroes=restored.lastMessage!.state!.players.map(p=>p.dungeonHero);
 expect(new Set(heroes).size).toBe(8);expect(heroes[1]).toBe('knight');expect(heroes[0]).not.toBe('knight');
 expect((await game.snapshot())!.players.map(p=>p.dungeonHero)).toEqual(heroes);
});
it('does not expose portraits or permit portrait selections in other games',async()=>{
 const game=await setup(0,false,2,'tile-kingdom');
 expect(game.host.lastMessage?.state?.players.every(p=>p.dungeonHero===undefined)).toBe(true);
 await game.sendAction(game.players[0],{type:'DUNGEON_HERO',hero:'pirate'});
 expect(game.players[0].lastMessage?.type).toBe('ERROR');
});

it('authenticates trade proposals and recipient replies through real room actor, keeps preparation and offer through reconnect',async()=>{
 const game=await setup(30,true,3);const room=(await game.snapshot())!,s=room.game as DungeonState;
 const get=(seat:number)=>{const groups=[s.deck,...s.players.map(p=>p.hand)];for(const g of groups){const i=g.findIndex(c=>c.slot==='weapon');if(i>=0){const c:Card=g.splice(i,1)[0];s.players[seat].gear.push(c);return c}}throw Error('No weapon')};
 const a=get(0),b=get(1),offer={type:'DUNGEON_GEAR_OFFER' as const,target:game.sessions[1].id,give:a.id,want:b.id};await game.storage.put('room',{...room,game:s});
 await game.sendAction(game.host,offer);expect(game.host.lastMessage?.type).toBe('ERROR');
 await game.sendAction(game.players[1],offer);expect(game.players[1].lastMessage?.type).toBe('ERROR');
 await game.action(game.players[0],offer);const state=(await game.snapshot())!.game as DungeonState,id=state.gearOffer!.id;
 expect(publicGame(state).gearOffer?.to).toBe(game.sessions[1].id);
 await game.sendAction(game.players[2],{type:'DUNGEON_GEAR_REPLY',offerId:id,accept:true});expect(game.players[2].lastMessage?.type).toBe('ERROR');
 await game.disconnect(game.players[1]);const recipient=await game.connect(game.sessions[1]);
 expect((recipient.lastMessage?.state?.game as ReturnType<typeof publicGame>).gearOffer?.id).toBe(id);
 await game.action(recipient,{type:'DUNGEON_GEAR_REPLY',offerId:id,accept:true});
 const result=(await game.snapshot())!.game as DungeonState;
 expect(result.players[0].gear).toContainEqual(b);expect(result.players[1].gear).toContainEqual(a);expect(result.gearOffer).toBeNull();expect(result.active).toBe(0);expect((await game.snapshot())!.deadline).toBe(room.deadline);
 await game.sendAction(recipient,{type:'DUNGEON_GEAR_REPLY',offerId:id,accept:true});expect(recipient.lastMessage?.type).toBe('ERROR');
});

it('assigns eight free colors automatically, preserves legacy join requests and validates tile-only changes',async()=>{
 const game=await setup(0,false,8,'tile-kingdom',true);
 expect((await game.snapshot())!.players.map(p=>p.color)).toEqual(['red','blue','green','yellow','purple','orange','pink','cyan']);
 await game.action(game.players[0],{type:'READY',ready:true});await game.action(game.players[0],{type:'TILE_COLOR',color:'teal'});
 expect((await game.snapshot())!.players[0]).toMatchObject({color:'teal',ready:false});expect(game.host.lastMessage?.state?.players[0].color).toBe('teal');
 for(const [socket,color] of [[game.players[1],'teal'],[game.host,'red'],[game.players[0],'invalid']] as const){await game.sendAction(socket,{type:'TILE_COLOR',color} as Action);expect(socket.lastMessage?.type).toBe('ERROR')}
 await game.disconnect(game.players[0]);const restored=await game.connect(game.sessions[0]);expect(restored.lastMessage?.state?.players[0].color).toBe('teal');
 await game.action(game.host,{type:'START_GAME'});await game.sendAction(restored,{type:'TILE_COLOR',color:'red'});expect(restored.lastMessage?.type).toBe('ERROR');
 const older=await setup(0,false,1,'tile-kingdom');const join=(nickname:string,color?:string)=>older.room.fetch(new Request('https://room.internal/join',{method:'POST',body:JSON.stringify({nickname,color})}));
 expect((await join('Old client','red')).status).toBe(409);expect((await join('Old hex client','#b83a3d')).status).toBe(409);expect((await join('Old allowed','purple')).status).toBe(201);expect((await join('New automatic')).status).toBe(201);
 expect((await older.snapshot())!.players.map(p=>p.color)).toEqual(['red','purple','blue']);
 for(const gameId of ['loot-betrayal','crown-conspiracy','seven-horizons','island-traders']){const other=await setup(0,false,2,gameId,true);expect((await other.snapshot())!.players.map(p=>p.color)).toEqual(['red','blue']);await other.sendAction(other.players[0],{type:'TILE_COLOR',color:'green'});expect(other.players[0].lastMessage?.type).toBe('ERROR')}
});

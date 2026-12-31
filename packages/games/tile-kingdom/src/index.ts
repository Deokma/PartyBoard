import { MAX_PLAYERS } from '../../../protocol/src/index';
export type Edge = "city" | "road" | "field";
export type FeatureKind = Edge | "monastery";
export type PieceKind = "normal" | "large" | "builder" | "pig";
export type Good = "wine" | "grain" | "cloth";
export const GOODS: Good[] = ["wine","grain","cloth"];
export type Goods = Record<Good,number>;
const emptyGoods = ():Goods => ({wine:0,grain:0,cloth:0});
export interface Expansions { inns?:boolean; traders?:boolean }
export const EXPANSION_TILES = {inns:18,traders:24} as const;
export interface FeatureDef {
  id: string;
  kind: FeatureKind;
  ports: number[];
  shields?: number;
  inn?:boolean;
  cathedral?:boolean;
  goods?:Good[];
  adjacentCities?: string[];
  /** Unrotated position in normalized tile coordinates. */
  anchor: [number, number];
}
export interface TileDef {
  id: string;
  edges: Edge[];
  features: FeatureDef[];
}
export interface PlacedTile { x: number; y: number; tileId: string; rotation: number }
export interface Meeple { player: string; x: number; y: number; featureId: string; piece?:PieceKind }
export interface GamePlayer { id: string; score: number; meeples: number; large?:boolean; builder?:boolean; pig?:boolean; goods?:Goods; tradeBonus?:number }
/** Positive tied majorities each earn 10, empty categories earn nothing.
 * Shared with the public score display to keep prediction and settlement identical. */
export function goodsStandings(players:readonly Pick<GamePlayer,"id"|"goods">[]){
  return GOODS.map(good=>{
    const quantities=players.map(p=>({player:p.id,quantity:p.goods?.[good]??0}));
    const maximum=Math.max(0,...quantities.map(p=>p.quantity));
    return {good,maximum,leaders:quantities.filter(p=>maximum>0&&p.quantity===maximum).map(p=>p.player),
      awards:quantities.map(p=>({...p,points:maximum>0&&p.quantity===maximum?10:0}))};
  });
}
export interface Position { x: number; y: number }
export interface Placement extends Position { rotation: number }
export type GamePhase = "tile" | "meeple" | "end" | "finished";
export type GameAction =
  | { type: "PLACE_TILE"; x: number; y: number; rotation: number }
  | { type: "PLACE_MEEPLE"; featureId: string; piece?:PieceKind }
  | { type: "SKIP_MEEPLE" }
  | { type: "END_TURN" };
export interface GameOptions extends Expansions { short?: boolean; simplified?: boolean }
export interface ScoreAward {
  /** Monotonically increasing 1-based scoring-event number. */
  sequence:number;
  /** Number of played non-start tiles when points were awarded. */
  turn:number;
  timing:"during"|"final";
  kind:FeatureKind;
  complete:boolean;
  reason:"completed-feature"|"final-feature"|"final-farm";
  featureKey:string;
  nodes:{x:number;y:number;featureId:string}[];
  /** Occupied monastery neighborhood or adjacent completed farm city tiles. */
  contextTiles?:Position[];
  /** Distinct feature tiles; occupied monastery neighborhood; or complete adjacent cities for a field. */
  units:number;
  shields:number;
  adjacentCompletedCities:number;
  pointsPerUnit:number;
  featurePoints:number;
  /** All claimants, including minority players who receive zero points. */
  awards:{player:string;meeples:number;majority:boolean;points:number; pigBonus?:number}[];
}
export interface PlayerScoreSummary {
  player:string;
  total:number;
  recorded:number;
  /** Points already present in old saved matches without a recorded ledger. */
  untracked:number;
  during:number;
  final:number;
  byKind:Record<FeatureKind,number>;
  tradeBonus?:number;
}
export interface GameState {
  board: PlacedTile[];
  players: GamePlayer[];
  deck: string[];
  currentPlayer: string;
  phase: GamePhase;
  currentTile: string | null;
  lastPlaced: Position | null;
  meeples: Meeple[];
  scored: string[];
  /** Optional for existing persisted rooms from pre-ledger versions. */
  scoreLedger?:ScoreAward[];
  discarded: number;
  simplified: boolean;
  expansions?:Expansions;
  extraTurn?:boolean;
  builderTriggered?:boolean;
  claimedGoods?:string[];
}
export interface PublicGame {
  scoreLedger?:ScoreAward[];
  scoreSummary?:PlayerScoreSummary[];
  board: PlacedTile[];
  players: GamePlayer[];
  currentPlayer: string;
  phase: GamePhase;
  currentTile: string | null;
  remaining: number;
  legalPlacements: Placement[];
  meepleOptions: string[];
  pieceOptions?:Partial<Record<PieceKind,string[]>>;
  expansions?:Expansions;
  extraTurn?:boolean;
  lastPlaced: Position | null;
  meeples: Meeple[];
  discarded: number;
}
const N = 0, E = 1, S = 2, W = 3;
const side = (s: number) => [s * 3, s * 3 + 1, s * 3 + 2];
const left = (s: number) => s * 3;
const middle = (s: number) => s * 3 + 1;
const right = (s: number) => s * 3 + 2;
const ports = (...ss: number[]) => ss.flatMap(side);
const field = (id: string, p: number[], anchor: [number, number], adjacentCities: string[] = []): FeatureDef =>
  ({ id, kind: "field", ports: p, anchor, adjacentCities });
const road = (id: string, s: number[], anchor: [number, number]): FeatureDef =>
  ({ id, kind: "road", ports: s.map(middle), anchor });
const city = (id: string, s: number[], anchor: [number, number], shields = 0): FeatureDef =>
  ({ id, kind: "city", ports: ports(...s), anchor, shields });
const monastery = (anchor: [number, number]): FeatureDef => ({ id: "m", kind: "monastery", ports: [], anchor });
const tile = (id: string, edges: Edge[], features: FeatureDef[]): TileDef => ({ id, edges, features });
const F: Edge = "field", R: Edge = "road", C: Edge = "city";
const cap = (id: string, shields = 0) => tile(id, [C,F,F,F], [
  city("c", [N], [.5,.17], shields), field("f", ports(E,S,W), [.5,.65], ["c"]),
]);
const adjacentCity = (id: string, shields = 0) => tile(id, [C,C,F,F], [
  city("c", [N,E], [.74,.26], shields), field("f", ports(S,W), [.28,.72], ["c"]),
]);
const oppositeCity = (id: string, shields = 0) => tile(id, [C,F,C,F], [
  city("c", [N,S], [.5,.5], shields), field("f0", side(E), [.84,.5], ["c"]), field("f1", side(W), [.16,.5], ["c"]),
]);
const tripleCity = (id: string, shields = 0) => tile(id, [C,C,F,C], [
  city("c", [N,E,W], [.5,.3], shields), field("f", side(S), [.5,.86], ["c"]),
]);
/** A new original tile set: all twelve boundary positions explicitly partitioned.
 * On each side the ports are numbered clockwise. Opposite sides reverse their port order.
 * City edges have three city ports; roads use only their central road port and split fields.
 */
const defs = [
  tile("start", [C,R,F,R], [
    city("c",[N],[.5,.14]), road("r",[E,W],[.5,.55]),
    field("f0",[left(E),right(W)],[.5,.35],["c"]),field("f1",[right(E),...side(S),left(W)],[.5,.83]),
  ]),
  tile("abbey",[F,F,F,F],[field("f",ports(N,E,S,W),[.22,.65]),monastery([.5,.5])]),
  tile("abbey-road",[F,F,R,F],[field("f",[...ports(N,E,W),left(S),right(S)],[.24,.32]),road("r",[S],[.5,.82]),monastery([.5,.45])]),
  tile("straight",[R,F,R,F],[
    road("r",[N,S],[.5,.5]),field("f0",[right(N),...side(E),left(S)],[.81,.5]),field("f1",[left(N),right(S),...side(W)],[.19,.5]),
  ]),
  tile("bend",[R,R,F,F],[
    road("r",[N,E],[.68,.32]),field("f0",[right(N),left(E)],[.88,.12]),field("f1",[left(N),right(E),...ports(S,W)],[.32,.68]),
  ]),
  tile("junction",[R,R,R,F],[
    road("r0",[N],[.5,.22]),road("r1",[E],[.79,.5]),road("r2",[S],[.5,.79]),
    field("f0",[right(N),left(E)],[.81,.19]),field("f1",[right(E),left(S)],[.81,.81]),field("f2",[right(S),...side(W),left(N)],[.19,.5]),
  ]),
  tile("crossroads",[R,R,R,R],[
    road("r0",[N],[.5,.22]),road("r1",[E],[.79,.5]),road("r2",[S],[.5,.79]),road("r3",[W],[.22,.5]),
    field("f0",[right(N),left(E)],[.81,.19]),field("f1",[right(E),left(S)],[.81,.81]),field("f2",[right(S),left(W)],[.19,.81]),field("f3",[right(W),left(N)],[.19,.19]),
  ]),
  cap("city-cap"),cap("city-cap-shield",1),
  tile("city-road",[C,F,R,F],[
    city("c",[N],[.5,.16]),road("r",[S],[.5,.58]),field("f0",[...side(E),left(S)],[.83,.5],["c"]),field("f1",[right(S),...side(W)],[.17,.5],["c"]),
  ]),
  tile("city-road-east",[C,R,F,F],[
    city("c",[N],[.5,.16]),road("r",[E],[.65,.43]),field("f0",[left(E)],[.87,.28],["c"]),field("f1",[right(E),...ports(S,W)],[.27,.68],["c"]),
  ]),
  tile("city-road-west",[C,F,F,R],[
    city("c",[N],[.5,.16]),road("r",[W],[.35,.43]),field("f0",[right(W)],[.13,.28],["c"]),field("f1",[...ports(E,S),left(W)],[.73,.68],["c"]),
  ]),
  tile("city-cross-road",[C,R,F,R],[
    city("c",[N],[.5,.14]),road("r",[E,W],[.5,.66]),field("f0",[left(E),right(W)],[.5,.39],["c"]),field("f1",[right(E),...side(S),left(W)],[.5,.87]),
  ]),
  adjacentCity("city-corner"), adjacentCity("city-corner-shield",1),
  oppositeCity("city-span"), oppositeCity("city-span-shield",1),
  tile("city-twins-corner",[C,C,F,F],[
    city("c0",[N],[.39,.14]),city("c1",[E],[.86,.56]),field("f",ports(S,W),[.35,.65],["c0","c1"]),
  ]),
  tile("city-twins",[C,F,C,F],[
    city("c0",[N],[.5,.13]),city("c1",[S],[.5,.87]),field("f",ports(E,W),[.5,.5],["c0","c1"]),
  ]),
  tripleCity("city-three"),tripleCity("city-three-shield",1),
  tile("city-three-road",[C,C,R,C],[
    city("c",[N,E,W],[.5,.26]),road("r",[S],[.5,.76]),field("f0",[left(S)],[.76,.86],["c"]),field("f1",[right(S)],[.24,.86],["c"]),
  ]),
  tile("city-all",[C,C,C,C],[city("c",[N,E,S,W],[.5,.5],1)]),
  tile("city-corner-road",[C,C,R,R],[
    city("c",[N,E],[.72,.27]),road("r",[S,W],[.32,.68]),field("f0",[left(S),right(W)],[.59,.52],["c"]),field("f1",[right(S),left(W)],[.13,.87]),
  ]),
  tile("city-twins-road",[C,R,C,R],[
    city("c0",[N],[.5,.14]),city("c1",[S],[.5,.86]),road("r",[E,W],[.5,.5]),
    field("f0",[left(E),right(W)],[.5,.32],["c0"]),field("f1",[right(E),left(W)],[.5,.68],["c1"]),
  ]),
];
const expansionDefs:TileDef[]=[];
const expansionCounts:Record<"inns"|"traders",Record<string,number>>={inns:{},traders:{}};
function bonusTile(pack:"inns"|"traders",base:string,suffix:string,count:number,kind?:FeatureKind,extra:Partial<FeatureDef>={}){
  const source=defs.find(d=>d.id===base)!;
  const target=source.features.find(f=>f.kind===kind);
  const id=pack+"-"+suffix;
  expansionDefs.push({...source,id,features:source.features.map(f=>f===target?{...f,...extra}:{...f})});
  expansionCounts[pack][id]=count;
}
for(const base of ["straight","bend","city-cross-road","city-road","city-corner-road","abbey-road"])
  bonusTile("inns",base,base+"-inn",1,"road",{inn:true});
bonusTile("inns","city-three","cathedral-three",1,"city",{cathedral:true});
bonusTile("inns","city-all","cathedral-all",1,"city",{cathedral:true,shields:0});
for(const base of ["abbey","junction","city-cap","city-corner","city-twins"])
  bonusTile("inns",base,base,2);
for(const [good,a,b,ac,bc] of [
  ["wine","city-cap","city-corner",5,4],
  ["grain","city-three","city-road",3,3],
  ["cloth","city-span","city-twins-road",3,2],
] as const){
  bonusTile("traders",a,good+"-"+a,ac,"city",{goods:[good]});
  bonusTile("traders",b,good+"-"+b,bc,"city",{goods:[good]});
}
for(const base of ["bend","straight","junction","abbey-road"])bonusTile("traders",base,base,1);
export const TILE_DEFS: Record<string, TileDef> = Object.fromEntries([...defs,...expansionDefs].map(d => [d.id,d]));
export const EXPANSION_COUNTS=expansionCounts;
export const TILE_COUNTS: Record<string,number> = {
  start:1, abbey:4, "abbey-road":2, straight:8, bend:9, junction:4, crossroads:1,
  "city-cap":5,"city-cap-shield":2,"city-road":3,"city-road-east":3,"city-road-west":3,"city-cross-road":3,
  "city-corner":4,"city-corner-shield":2,"city-span":2,"city-span-shield":1,
  "city-twins-corner":3,"city-twins":2,"city-three":2,"city-three-shield":2,"city-three-road":2,"city-all":1,
  "city-corner-road":2,"city-twins-road":1,
};
/** Both UI and engine use the same deck plan. Short games have a fixed total;
 * enabled expansions replace some duplicates, not an entire additional deck.
 * Every original base tile class remains represented. */
export function tileDeckCounts(playerCount:number, options:GameOptions={}){
  const baseFull=Object.values(TILE_COUNTS).reduce((n,count)=>n+count,0)-TILE_COUNTS.start!;
  const innsFull=options.inns?EXPANSION_TILES.inns:0;
  const tradersFull=options.traders?EXPANSION_TILES.traders:0;
  const full=baseFull+innsFull+tradersFull;
  if(!options.short)return {base:baseFull,inns:innsFull,traders:tradersFull,total:full};
  const total=playerCount>5?Math.ceil(35/playerCount)*playerCount:35;
  if(!innsFull&&!tradersFull)return {base:total,inns:0,traders:0,total};
  const base=Math.max(Object.keys(TILE_COUNTS).length-1,Math.round(total*baseFull/full));
  const remaining=total-base;
  const inns=Math.round(remaining*innsFull/(innsFull+tradersFull));
  return {base,inns,traders:remaining-inns,total};
}
export function getTileDef(id: string): TileDef {
  const d = TILE_DEFS[id]; if (!d) throw new Error("UNKNOWN_TILE"); return d;
}
/** Rotations are quarter-turns clockwise (0..3). */
export function rotatePort(port: number, rotation: number): number { return (port + rotation * 3) % 12; }
export function rotateAnchor(anchor: [number,number], rotation: number): [number,number] {
  let [x,y] = anchor; for(let i=0;i<rotation;i++) [x,y] = [1-y,x]; return [x,y];
}
export function rotatedEdge(tileId: string, s: number, rotation: number): Edge {
  return getTileDef(tileId).edges[(s - rotation + 4) % 4]!;
}
const DELTAS: Position[] = [{x:0,y:-1},{x:1,y:0},{x:0,y:1},{x:-1,y:0}];
const key = (x: number,y: number) => x + "," + y;
const featureKey = (x:number,y:number,id:string) => key(x,y) + "/" + id;
const boardMap = (board: PlacedTile[]) => new Map(board.map(t => [key(t.x,t.y),t]));
const validRotation = (r: number) => Number.isInteger(r) && r >= 0 && r <= 3;
function integerPosition(x: number,y: number) { return Number.isInteger(x) && Number.isInteger(y) && Math.abs(x) <= 114 && Math.abs(y) <= 114; }
function legalAt(map:Map<string,PlacedTile>, tileId:string, x:number,y:number,rotation:number): boolean {
  if(!integerPosition(x,y) || !validRotation(rotation) || map.has(key(x,y))) return false;
  let touches = false;
  for(let s=0; s<4; s++){
    const d = DELTAS[s]!;
    const n = map.get(key(x+d.x,y+d.y));
    if(n){ touches = true; if(rotatedEdge(tileId,s,rotation) !== rotatedEdge(n.tileId,(s+2)%4,n.rotation)) return false; }
  }
  return touches;
}
export function isLegalPlacement(board:PlacedTile[], tileId:string, p:Placement):boolean {
  return legalAt(boardMap(board),tileId,p.x,p.y,p.rotation);
}
export function legalPlacements(board:PlacedTile[], tileId:string):Placement[] {
  const map = boardMap(board);
  const candidates = new Map<string,Position>();
  for(const t of board) for(const d of DELTAS){
    const x=t.x+d.x,y=t.y+d.y; const k=key(x,y);
    if(!map.has(k)) candidates.set(k,{x,y});
  }
  const out:Placement[]=[];
  for(const {x,y} of candidates.values()) for(let r=0;r<4;r++) if(legalAt(map,tileId,x,y,r)) out.push({x,y,rotation:r});
  return out;
}
interface FeatureNode { key:string; tile:PlacedTile; feature:FeatureDef }
export interface FeatureComponent { key:string; kind:FeatureKind; nodes:FeatureNode[]; complete:boolean; points:number; adjacentCityKeys:string[] }
interface Analysis { components:FeatureComponent[]; byNode:Map<string,FeatureComponent> }
function analyze(board:PlacedTile[]):Analysis {
  const map=boardMap(board);
  const nodes=new Map<string,FeatureNode>();
  const byPort=new Map<string,FeatureNode>();
  for(const t of board) for(const f of getTileDef(t.tileId).features) {
    const k=featureKey(t.x,t.y,f.id);
    const n={key:k,tile:t,feature:f};
    nodes.set(k,n);
    for(const port of f.ports) byPort.set(key(t.x,t.y)+"/"+rotatePort(port,t.rotation),n);
  }
  const byNode=new Map<string,FeatureComponent>();
  const components:FeatureComponent[]=[];
  for(const start of nodes.values()){
    if(byNode.has(start.key)) continue;
    const c:FeatureComponent={key:start.key,kind:start.feature.kind,nodes:[],complete:true,points:0,adjacentCityKeys:[]};
    const stack=[start]; byNode.set(start.key,c);
    while(stack.length){
      const n=stack.pop()!;
      c.nodes.push(n);
      const {x,y,rotation}=n.tile;
      for(const p of n.feature.ports){
        const rp=rotatePort(p,rotation);
        const s=Math.floor(rp/3), off=rp%3, d=DELTAS[s]!;
        const nx=x+d.x,ny=y+d.y;
        const opposite=((s+2)%4)*3+(2-off);
        const peer=byPort.get(key(nx,ny)+"/"+opposite);
        if(!peer || peer.feature.kind!==c.kind){ c.complete=false; continue; }
        if(!byNode.has(peer.key)){ byNode.set(peer.key,c); stack.push(peer); }
      }
    }
    c.key=c.nodes.map(n=>n.key).sort().join("|");
    const tileCount=new Set(c.nodes.map(n=>key(n.tile.x,n.tile.y))).size;
    const shields=c.nodes.reduce((sum,n)=>sum+(n.feature.shields??0),0);
    if(c.kind==="city"){
      const cathedral=c.nodes.some(n=>n.feature.cathedral);
      c.points=(tileCount+shields)*(cathedral?(c.complete?3:0):(c.complete?2:1));
    } else if(c.kind==="road"){
      const inn=c.nodes.some(n=>n.feature.inn);
      c.points=tileCount*(inn?(c.complete?2:0):1);
    }
    else if(c.kind==="monastery"){
      const {x,y}=start.tile; let count=0;
      for(let dx=-1;dx<=1;dx++) for(let dy=-1;dy<=1;dy++) if(map.has(key(x+dx,y+dy))) count++;
      c.points=count; c.complete=count===9;
    } else { c.complete=false; }
    components.push(c);
  }
  // Farms score each distinct completed adjacent city, not each city segment.
  for(const c of components) if(c.kind==="field"){
    const cityKeys=new Set<string>();
    for(const n of c.nodes) for(const cityId of n.feature.adjacentCities??[]){
      const cityComp=byNode.get(featureKey(n.tile.x,n.tile.y,cityId));
      if(cityComp?.kind==="city" && cityComp.complete) cityKeys.add(cityComp.key);
    }
    c.adjacentCityKeys=[...cityKeys]; c.points=3*cityKeys.size;
  }
  return {components,byNode};
}
export function featureComponents(board:PlacedTile[]):FeatureComponent[] { return analyze(board).components; }
function meeplesFor(c:FeatureComponent, meeples:Meeple[]) {
  const nodes=new Set(c.nodes.map(n=>n.key));
  return meeples.filter(m=>nodes.has(featureKey(m.x,m.y,m.featureId)));
}
const pieceOf=(m:Meeple):PieceKind=>m.piece??"normal";
const isClaim=(m:Meeple)=>pieceOf(m)==="normal"||pieceOf(m)==="large";
const strength=(m:Meeple)=>pieceOf(m)==="large"?2:isClaim(m)?1:0;
export function pieceOptions(state:GameState):Partial<Record<PieceKind,string[]>>{
  if(state.phase!=="meeple" || !state.lastPlaced)return {};
  const player=state.players.find(p=>p.id===state.currentPlayer);
  const t=boardMap(state.board).get(key(state.lastPlaced.x,state.lastPlaced.y));
  if(!player||!t)return {};
  const graph=analyze(state.board),out:Partial<Record<PieceKind,string[]>>={};
  const add=(piece:PieceKind,id:string)=>(out[piece]??=[]).push(id);
  for(const f of getTileDef(t.tileId).features){
    if(state.simplified&&f.kind==="field")continue;
    const c=graph.byNode.get(featureKey(t.x,t.y,f.id));if(!c)continue;
    const claims=meeplesFor(c,state.meeples).filter(isClaim);
    if(!claims.length){
      if(player.meeples>0)add("normal",f.id);
      if(state.expansions?.inns&&player.large)add("large",f.id);
    }
    if(state.expansions?.traders&&claims.some(m=>m.player===player.id)){
      if(player.builder&&(f.kind==="city"||f.kind==="road"))add("builder",f.id);
      if(player.pig&&f.kind==="field")add("pig",f.id);
    }
  }
  return out;
}
export function meepleOptions(state:GameState):string[] {
  return pieceOptions(state).normal??[];
}
function copyScoreLedger(ledger:ScoreAward[]|undefined):ScoreAward[] {
  return (ledger??[]).map(entry=>({...entry,nodes:entry.nodes.map(node=>({...node})),
    contextTiles:entry.contextTiles?.map(tile=>({...tile})),awards:entry.awards.map(award=>({...award}))}));
}
function uniquePositions(list:Position[]):Position[] {
  return [...new Map(list.map(({x,y})=>[key(x,y),{x,y}])).values()];
}
function scoreAward(state:GameState,c:FeatureComponent,final:boolean,awards:ScoreAward["awards"],components:FeatureComponent[]):ScoreAward {
  const tileCount=uniquePositions(c.nodes.map(n=>n.tile)).length;
  const shields=c.kind==="city"?c.nodes.reduce((sum,n)=>sum+(n.feature.shields??0),0):0;
  const adjacentCompletedCities=c.kind==="field"?c.adjacentCityKeys.length:0;
  const units=c.kind==="monastery"?c.points:c.kind==="field"?adjacentCompletedCities:tileCount;
  const pointsPerUnit=c.kind==="city"?(c.nodes.some(n=>n.feature.cathedral)?(c.complete?3:0):(c.complete?2:1)):c.kind==="road"?(c.nodes.some(n=>n.feature.inn)?(c.complete?2:0):1):c.kind==="field"?3:1;
  let contextTiles:Position[]|undefined;
  if(c.kind==="monastery"){
    const {x,y}=c.nodes[0]!.tile;
    contextTiles=uniquePositions(state.board.filter(tile=>Math.abs(tile.x-x)<=1&&Math.abs(tile.y-y)<=1));
  } else if(c.kind==="field"){
    const cityKeys=new Set(c.adjacentCityKeys);
    contextTiles=uniquePositions(components.filter(city=>cityKeys.has(city.key)).flatMap(city=>city.nodes.map(node=>node.tile)));
  }
  return {
    sequence:(state.scoreLedger?.length??0)+1,turn:Math.max(0,state.board.length-1),
    timing:final?"final":"during",kind:c.kind,complete:c.complete,
    reason:!final?"completed-feature":c.kind==="field"?"final-farm":"final-feature",
    featureKey:c.key,nodes:c.nodes.map(n=>({x:n.tile.x,y:n.tile.y,featureId:n.feature.id})),
    ...(contextTiles===undefined?{}:{contextTiles}),
    units,shields,adjacentCompletedCities,pointsPerUnit,featurePoints:c.points,awards,
  };
}
function playerScoreSummary(state:GameState):PlayerScoreSummary[] {
  return state.players.map(player=>{
    const byKind:Record<FeatureKind,number>={road:0,city:0,monastery:0,field:0};
    let during=0,final=0;
    for(const entry of state.scoreLedger??[]){
      const points=entry.awards.find(award=>award.player===player.id)?.points??0;
      byKind[entry.kind]+=points;
      if(entry.timing==="during") during+=points;else final+=points;
    }
    const tradeBonus=player.tradeBonus??0;
    final+=tradeBonus;
    const recorded=during+final;
    return {player:player.id,total:player.score,recorded,untracked:player.score-recorded,during,final,byKind,...(tradeBonus?{tradeBonus}:{})};
  });
}
function awardAndReturn(state:GameState,c:FeatureComponent,final:boolean,components:FeatureComponent[]) {
  const men=meeplesFor(c,state.meeples);
  const claims=men.filter(isClaim);
  if(!claims.length)return;
  const counts=new Map<string,number>();
  for(const m of claims)counts.set(m.player,(counts.get(m.player)??0)+strength(m));
  const majority=Math.max(...counts.values()),awards:ScoreAward["awards"]=[];
  for(const player of state.players){
    const num=counts.get(player.id)??0,wins=num===majority;
    const pigBonus=wins&&c.kind==="field"&&men.some(m=>m.player===player.id&&pieceOf(m)==="pig")?c.adjacentCityKeys.length:0;
    const points=wins?c.points+pigBonus:0;
    if(num)awards.push({player:player.id,meeples:num,majority:wins,points,...(pigBonus?{pigBonus}:{})});
    player.score+=points;
    for(const man of men.filter(m=>m.player===player.id)){
      const piece=pieceOf(man);
      if(piece==="normal")player.meeples++;
      else player[piece]=true;
    }
  }
  (state.scoreLedger??=[]).push(scoreAward(state,c,final,awards,components));
  const removed=new Set(men);
  state.meeples=state.meeples.filter(m=>!removed.has(m));
  state.scored.push(c.key);
}
function scoreCompleted(state:GameState) {
  const done=new Set(state.scored),components=analyze(state.board).components;
  for(const c of components)if(c.complete&&c.kind!=="field"&&!done.has(c.key)){
    // Goods go to the player who completed the city, even if it is unclaimed or rival-owned.
    if(state.expansions?.traders&&c.kind==="city"&&!(state.claimedGoods??[]).includes(c.key)){
      const goods=c.nodes.flatMap(n=>n.feature.goods??[]);
      const player=state.players.find(p=>p.id===state.currentPlayer)!;
      if(goods.length){
        for(const good of goods)(player.goods??=emptyGoods())[good]++;
        (state.claimedGoods??=[]).push(c.key);
      }
    }
    awardAndReturn(state,c,false,components);
  }
}
function finish(state:GameState) {
  const done=new Set(state.scored),components=analyze(state.board).components;
  for(const c of components)if(!done.has(c.key))awardAndReturn(state,c,true,components);
  if(state.expansions?.traders){
    for(const standing of goodsStandings(state.players))for(const award of standing.awards){
      if(!award.points)continue;
      const p=state.players.find(p=>p.id===award.player)!;
      p.score+=award.points;p.tradeBonus=(p.tradeBonus??0)+award.points;
    }
  }
  state.phase="finished";state.currentTile=null;state.lastPlaced=null;state.deck=[];state.extraTurn=false;state.builderTriggered=false;
}
function draw(state:GameState) {
  // Preserve the last placement for the shared board highlight while the next
  // player draws. Meeple options are still restricted to the meeple phase.
  while(state.deck.length){
    const id=state.deck.pop()!;
    if(legalPlacements(state.board,id).length){ state.currentTile=id; state.phase="tile"; return; }
    state.discarded++;
  }
  finish(state);
}
function randomIndex(max:number) {
  // Rejection sampling avoids modulo bias, including in Workers.
  const value=new Uint32Array(1); const limit=Math.floor(2**32/max)*max;
  do { crypto.getRandomValues(value); } while(value[0]!>=limit);
  return value[0]!%max;
}
function shuffle<T>(list:T[]):T[] { for(let i=list.length-1;i>0;i--){const j=randomIndex(i+1);[list[i],list[j]]=[list[j]!,list[i]!];}return list; }
export function createGame(players:string[], options:GameOptions={}):GameState {
  if(players.length<2 || players.length>MAX_PLAYERS || new Set(players).size!==players.length || players.some(p=>typeof p!=="string" || !p)) throw new Error("INVALID_PLAYERS");
  const expand=(counts:Record<string,number>)=>Object.entries(counts).flatMap(([id,count])=>id==="start"?[]:Array(count).fill(id) as string[]);
  const count=tileDeckCounts(players.length,options);
  const select=(pool:string[],size:number,criteria:((id:string)=>boolean)[])=>{
    const available=shuffle([...pool]),picked:string[]=[];
    for(const criterion of criteria){
      if(picked.length>=size)break;
      const i=available.findIndex(criterion);
      if(i>=0)picked.push(available.splice(i,1)[0]!);
    }
    return [...picked,...available.slice(0,size-picked.length)];
  };
  const base=expand(TILE_COUNTS),inns=expand(expansionCounts.inns),traders=expand(expansionCounts.traders);
  const everyBase=Object.keys(TILE_COUNTS).filter(id=>id!=="start").map(key=>(id:string)=>id===key);
  const has=(pred:(f:FeatureDef)=>boolean)=>(id:string)=>getTileDef(id).features.some(pred);
  const deck=options.short?shuffle([
    ...select(base,count.base,everyBase),
    ...select(inns,count.inns,[has(f=>!!f.inn),has(f=>!!f.cathedral),has(f=>!!f.inn)]),
    ...select(traders,count.traders,GOODS.map(g=>has(f=>!!f.goods?.includes(g))))
  ]):shuffle([...base,...(options.inns?inns:[]),...(options.traders?traders:[])]);
  const state:GameState={
    board:[{x:0,y:0,tileId:"start",rotation:0}],players:players.map(id=>({id,score:0,meeples:7,...(options.inns?{large:true}:{}),...(options.traders?{builder:true,pig:true,goods:emptyGoods()}: {})})),deck,
    currentPlayer:players[0]!,phase:"tile",currentTile:null,lastPlaced:null,meeples:[],scored:[],scoreLedger:[],discarded:0,simplified:!!options.simplified,
    ...(options.inns||options.traders?{expansions:{inns:!!options.inns,traders:!!options.traders},claimedGoods:[],extraTurn:false,builderTriggered:false}:{}),
  };
  draw(state);return state;
}
function makeCopy(s:GameState):GameState {
  return {...s, board:s.board.map(t=>({...t})), players:s.players.map(p=>({...p,...(p.goods?{goods:{...p.goods}}:{})})),claimedGoods:s.claimedGoods?[...s.claimedGoods]:undefined,deck:[...s.deck],meeples:s.meeples.map(m=>({...m})),scored:[...s.scored],scoreLedger:copyScoreLedger(s.scoreLedger),lastPlaced:s.lastPlaced?{...s.lastPlaced}:null };
}
function advanceTurn(state:GameState) {
  state.extraTurn=false;state.builderTriggered=false;
  const i=state.players.findIndex(p=>p.id===state.currentPlayer);
  state.currentPlayer=state.players[(i+1)%state.players.length]!.id;
  draw(state);
}
function resolveTurn(state:GameState) {
  const bonus=state.builderTriggered&&!state.extraTurn;
  scoreCompleted(state);
  if(bonus){state.extraTurn=true;state.builderTriggered=false;draw(state);}
  else advanceTurn(state);
}
export function applyGameAction(state:GameState,player:string,action:GameAction):GameState {
  if(state.currentPlayer!==player) throw new Error("NOT_YOUR_TURN");
  if(state.phase==="finished") throw new Error("GAME_FINISHED");
  const next=makeCopy(state);
  switch(action.type){
    case "PLACE_TILE": {
      if(state.phase!=="tile" || !state.currentTile) throw new Error("WRONG_PHASE");
      const {x,y,rotation}=action;
      if(!isLegalPlacement(state.board,state.currentTile,{x,y,rotation})) throw new Error("ILLEGAL_PLACEMENT");
      next.board.push({x,y,tileId:state.currentTile,rotation});
      next.lastPlaced={x,y}; next.currentTile=null; next.phase="meeple";
      if(next.expansions?.traders&&!next.extraTurn){
        const graph=analyze(next.board);
        next.builderTriggered=next.meeples.some(m=>{
          if(m.player!==player||pieceOf(m)!=="builder")return false;
          const component=graph.byNode.get(featureKey(m.x,m.y,m.featureId));
          return !!component&&component.nodes.some(n=>n.tile.x===x&&n.tile.y===y);
        });
      }
      // Nothing to claim: settle completed features and pass the turn atomically.
      if(!Object.values(pieceOptions(next)).some(list=>list.length)) resolveTurn(next);
      return next;
    }
    case "PLACE_MEEPLE": {
      if(state.phase!=="meeple" || !state.lastPlaced) throw new Error("WRONG_PHASE");
      const piece=action.piece??"normal";
      if(!pieceOptions(state)[piece]?.includes(action.featureId))throw new Error("ILLEGAL_MEEPLE");
      next.meeples.push({player,x:state.lastPlaced.x,y:state.lastPlaced.y,featureId:action.featureId,...(piece==="normal"?{}:{piece})});
      const owner=next.players.find(p=>p.id===player)!;
      if(piece==="normal")owner.meeples--;else owner[piece]=false;
      resolveTurn(next); return next;
    }
    case "SKIP_MEEPLE": {
      if(state.phase!=="meeple") throw new Error("WRONG_PHASE");
      resolveTurn(next); return next;
    }
    case "END_TURN": {
      if(state.phase!=="end") throw new Error("WRONG_PHASE");
      // Compatibility for rooms saved by older versions at the completed-meeple phase.
      advanceTurn(next); return next;
    }
    default: throw new Error("INVALID_ACTION");
  }
}
export function publicGame(state:GameState):PublicGame {
  return {
    scoreLedger:copyScoreLedger(state.scoreLedger),
    ...(state.phase==="finished"?{scoreSummary:playerScoreSummary(state)}:{}),
    board:state.board.map(t=>({...t})),players:state.players.map(p=>({...p,...(p.goods?{goods:{...p.goods}}:{})})),currentPlayer:state.currentPlayer,
    ...(state.expansions?{expansions:{...state.expansions},pieceOptions:pieceOptions(state),extraTurn:!!state.extraTurn}:{}),
    phase:state.phase,currentTile:state.currentTile,remaining:state.deck.length+(state.currentTile?1:0),
    legalPlacements:state.phase==="tile"&&state.currentTile?legalPlacements(state.board,state.currentTile):[],
    meepleOptions:meepleOptions(state),lastPlaced:state.lastPlaced?{...state.lastPlaced}:null,
    meeples:state.meeples.map(m=>({...m})),discarded:state.discarded,
  };
}
/** Used only by the authoritative server for configured timer/disconnect handling. */
export function autoTurn(state:GameState):GameState {
  if(state.phase==="finished") return state;
  const player=state.currentPlayer;
  let s=state;
  if(s.phase==="tile"){
    const p=s.currentTile?legalPlacements(s.board,s.currentTile)[0]:undefined;
    if(!p) throw new Error("NO_LEGAL_PLACEMENT");
    s=applyGameAction(s,player,{type:"PLACE_TILE",...p});
  }
  if(s.currentPlayer!==player || s.phase==="finished") return s;
  if(s.phase==="meeple") s=applyGameAction(s,player,{type:"SKIP_MEEPLE"});
  else if(s.phase==="end") s=applyGameAction(s,player,{type:"END_TURN"});
  return s;
}

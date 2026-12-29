import { MAX_PLAYERS } from '../../../protocol/src/index';
import {createIsland,RESOURCES,type Resource,type Island} from './topology';
export {RESOURCES,worldPoint,center} from './topology';
export type {Resource,Island} from './topology';
export type Resources=Record<Resource,number>;
export type BuildingKind='outpost'|'town';
type Player={id:string;resources:Resources};
type Building={owner:string;kind:BuildingKind};
type Offer={id:number;from:string;target:string|null;give:Resources;want:Resources;declined:string[]};
export type Phase='setup-outpost'|'setup-road'|'roll'|'storm'|'develop'|'finished';
export type IslandEvent={key:'setup'|'road'|'outpost'|'town'|'roll'|'storm'|'production'|'shortage'|'trade'|'offer'|'declined'|'turn'|'finished';player?:string;other?:string;value?:number|string;resource?:Resource;round:number};
export interface State{island:Island;players:Player[];bank:Resources;buildings:Record<string,Building>;roads:Record<string,string>;setupQueue:string[];setupIndex:number;setupVertex:string|null;phase:Phase;active:number;round:number;goal:number;maxRounds:number;stormTile:string|null;dice:[number,number]|null;offer:Offer|null;nextOfferId:number;events:IslandEvent[];winners:string[]}
export type IslandAction={type:'ISLAND_OUTPOST';vertex:string}|{type:'ISLAND_ROAD';edge:string}|{type:'ISLAND_TOWN';vertex:string}|{type:'ISLAND_ROLL'}|{type:'ISLAND_STORM';tile:string}|{type:'ISLAND_BANK_TRADE';give:Resource;want:Resource}|{type:'ISLAND_OFFER';target:string|null;give:Partial<Resources>;want:Partial<Resources>}|{type:'ISLAND_ACCEPT'|'ISLAND_DECLINE'|'ISLAND_CANCEL';offerId:number}|{type:'ISLAND_END'};
export const zero=():Resources=>({wood:0,clay:0,grain:0,wool:0,ore:0});
export const COSTS={road:{wood:1,clay:1},outpost:{wood:1,clay:1,grain:1,wool:1},town:{ore:2,grain:2}} as const;
const fail=(msg:string):never=>{throw Error(msg)};
const player=(s:State,id:string)=>s.players.find(p=>p.id===id);
const current=(s:State)=>s.players[s.active];
export function actor(s:State){return s.phase==='setup-outpost'||s.phase==='setup-road'?s.setupQueue[s.setupIndex]:current(s).id}
const count=(r:Resources)=>RESOURCES.reduce((sum,k)=>sum+r[k],0);
const ownedBuildings=(s:State,id:string,kind?:BuildingKind)=>Object.entries(s.buildings).filter(([,b])=>b.owner===id&&(!kind||b.kind===kind));
const ownedRoads=(s:State,id:string)=>Object.entries(s.roads).filter(([,p])=>p===id);
function event(s:State,e:Omit<IslandEvent,'round'>){s.events.push({...e,round:s.round});s.events=s.events.slice(-24)}
function canPay(p:Player,cost:Partial<Resources>){return RESOURCES.every(r=>p.resources[r]>=(cost[r]??0))}
function pay(s:State,p:Player,cost:Partial<Resources>){if(!canPay(p,cost))fail('Not enough resources');for(const r of RESOURCES){const n=cost[r]??0;p.resources[r]-=n;s.bank[r]+=n}}
function give(s:State,p:Player,r:Resource,n:number){const actual=Math.min(n,s.bank[r]);s.bank[r]-=actual;p.resources[r]+=actual;return actual}
function normalMap(raw:unknown):Resources{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail('Invalid resource map');
 const value=raw as Record<string,unknown>;if(Object.keys(value).some(k=>!RESOURCES.includes(k as Resource)))return fail('Invalid resource');
 const out=zero();for(const r of RESOURCES){const n=value[r]??0;if(typeof n!=='number'||!Number.isInteger(n)||n<0||n>9)return fail('Invalid amount');out[r]=n}
 if(count(out)<1||count(out)>9)return fail('Invalid trade amount');return out
}
const isResource=(r:unknown):r is Resource=>typeof r==='string'&&RESOURCES.includes(r as Resource);
export function createGame(ids:string[],short=false,rng=Math.random):State{
 if(ids.length<2||ids.length>MAX_PLAYERS||new Set(ids).size!==ids.length||ids.some(id=>!id))fail('Invalid players');
 const stock=ids.length>5?40:24;
 return {island:createIsland(rng,ids.length>5?3:2),players:ids.map(id=>({id,resources:zero()})),bank:{wood:stock,clay:stock,grain:stock,wool:stock,ore:stock},buildings:{},roads:{},setupQueue:[...ids,...ids.slice().reverse()],setupIndex:0,setupVertex:null,phase:'setup-outpost',active:0,round:1,goal:short?7:10,maxRounds:short?12:20,stormTile:null,dice:null,offer:null,nextOfferId:1,events:[],winners:[]}
}
function freeVertex(s:State,id:string){const v=s.island.vertices[id];return !!v&&!s.buildings[id]&&v.neighbors.every(n=>!s.buildings[n])}
function connectedForRoad(s:State,v:string,who:string){const b=s.buildings[v];return b?b.owner===who:s.island.vertices[v].edges.some(e=>s.roads[e]===who)}
function possibleRoad(s:State,id:string,who:string,setup=false){
 const e=s.island.edges[id];if(!e||s.roads[id]||ownedRoads(s,who).length>=15)return false;
 if(setup)return e.a===s.setupVertex||e.b===s.setupVertex;
 return connectedForRoad(s,e.a,who)||connectedForRoad(s,e.b,who)
}
function possibleOutpost(s:State,id:string,who:string,setup=false){
 if(!freeVertex(s,id)||ownedBuildings(s,who,'outpost').length>=5)return false;
 return setup||s.island.vertices[id].edges.some(e=>s.roads[e]===who)
}
export function largestNetwork(s:State,who:string){
 const unseen=new Set(ownedRoads(s,who).map(([id])=>id));let best=0;
 while(unseen.size){const first=unseen.values().next().value as string,queue=[first];unseen.delete(first);let n=0;
  while(queue.length){const id=queue.pop()!,e=s.island.edges[id];n++;
   for(const v of [e.a,e.b]){if(s.buildings[v]&&s.buildings[v].owner!==who)continue;
    for(const next of s.island.vertices[v].edges)if(unseen.delete(next))queue.push(next)}
  }best=Math.max(best,n)
 }return best
}
export function scores(s:State){
 const networks=s.players.map(p=>({id:p.id,length:largestNetwork(s,p.id)})),best=Math.max(0,...networks.map(n=>n.length)),sole=best>=5&&networks.filter(n=>n.length===best).length===1?networks.find(n=>n.length===best)?.id:null;
 return s.players.map(p=>{const outposts=ownedBuildings(s,p.id,'outpost').length,towns=ownedBuildings(s,p.id,'town').length,network=networks.find(n=>n.id===p.id)!.length,bonus=sole===p.id?2:0;return{id:p.id,outposts,towns,network,bonus,total:outposts+towns*2+bonus,resources:count(p.resources)}})
}
export function marketRate(s:State,id:string){const coast=ownedBuildings(s,id).filter(([v])=>s.island.vertices[v].coastal);return coast.some(([,b])=>b.kind==='town')?2:coast.length?3:4}
function finish(s:State){const ranked=scores(s).sort((a,b)=>b.total-a.total||b.resources-a.resources);s.winners=ranked.filter(p=>p.total===ranked[0].total&&p.resources===ranked[0].resources).map(p=>p.id);s.phase='finished';s.offer=null;event(s,{key:'finished'})}
function checkWin(s:State){if(scores(s).some(p=>p.total>=s.goal))finish(s)}
function next(s:State){s.offer=null;s.dice=null;s.active=(s.active+1)%s.players.length;if(s.active===0){if(s.round>=s.maxRounds){finish(s);return}s.round++}s.phase='roll';event(s,{key:'turn',player:actor(s)})}
function produce(s:State,number:number){
 for(const r of RESOURCES){
  const demands=new Map<string,number>();
  for(const t of s.island.tiles){if(t.id===s.stormTile||t.terrain!==r||t.number!==number)continue;for(const v of t.vertices){const b=s.buildings[v];if(b)demands.set(b.owner,(demands.get(b.owner)??0)+(b.kind==='town'?2:1))}}
  const total=[...demands.values()].reduce((a,b)=>a+b,0);if(total>s.bank[r]){if(total)event(s,{key:'shortage',resource:r});continue}
  for(const [id,n] of demands){give(s,player(s,id)!,r,n);event(s,{key:'production',player:id,resource:r,value:n})}
 }
}
function clone(s:State){return JSON.parse(JSON.stringify(s)) as State}
export function applyGameAction(original:State,who:string,a:IslandAction,rng=Math.random):State{
 if(original.phase==='finished'||!player(original,who))fail('Invalid player or finished game');
 const active=actor(original);
 const response=a.type==='ISLAND_ACCEPT'||a.type==='ISLAND_DECLINE';
 if(active!==who&&!response)fail('Not your turn');
 const s=clone(original),p=player(s,who)!;
 if(s.phase==='setup-outpost'&&a.type==='ISLAND_OUTPOST'){
  if(!possibleOutpost(s,a.vertex,who,true))fail('Illegal outpost');s.buildings[a.vertex]={owner:who,kind:'outpost'};s.setupVertex=a.vertex;s.phase='setup-road';event(s,{key:'setup',player:who,value:a.vertex});
  if(s.setupIndex>=s.players.length){for(const tid of s.island.vertices[a.vertex].tiles){const t=s.island.tiles.find(t=>t.id===tid)!;if(t.terrain!=='lagoon')give(s,p,t.terrain,1)}}
  return s
 }
 if(s.phase==='setup-road'&&a.type==='ISLAND_ROAD'){
  if(!possibleRoad(s,a.edge,who,true))fail('Illegal setup road');s.roads[a.edge]=who;s.setupVertex=null;event(s,{key:'road',player:who,value:a.edge});s.setupIndex++;
  if(s.setupIndex===s.setupQueue.length){s.phase='roll';s.active=0;event(s,{key:'turn',player:actor(s)})}else s.phase='setup-outpost';return s
 }
 if(s.phase==='roll'&&a.type==='ISLAND_ROLL'){
  const dice:[number,number]=[1+Math.min(5,Math.floor(rng()*6)),1+Math.min(5,Math.floor(rng()*6))];s.dice=dice;const n=dice[0]+dice[1];event(s,{key:'roll',player:who,value:n});
  if(n===7)s.phase='storm';else{produce(s,n);s.phase='develop'}return s
 }
 if(s.phase==='storm'&&a.type==='ISLAND_STORM'){
  if(a.tile===s.stormTile||!s.island.tiles.some(t=>t.id===a.tile&&t.terrain!=='lagoon'))fail('Invalid storm tile');s.stormTile=a.tile;s.phase='develop';event(s,{key:'storm',player:who,value:a.tile});return s
 }
 if(s.phase!=='develop')return fail('Wrong phase');
 if(a.type==='ISLAND_ROAD'){if(!possibleRoad(s,a.edge,who))fail('Illegal road');pay(s,p,COSTS.road);s.roads[a.edge]=who;event(s,{key:'road',player:who,value:a.edge});checkWin(s);return s}
 if(a.type==='ISLAND_OUTPOST'){if(!possibleOutpost(s,a.vertex,who))fail('Illegal outpost');pay(s,p,COSTS.outpost);s.buildings[a.vertex]={owner:who,kind:'outpost'};event(s,{key:'outpost',player:who,value:a.vertex});checkWin(s);return s}
 if(a.type==='ISLAND_TOWN'){const b=s.buildings[a.vertex];if(!b||b.owner!==who||b.kind!=='outpost'||ownedBuildings(s,who,'town').length>=4)fail('Illegal town');pay(s,p,COSTS.town);b.kind='town';event(s,{key:'town',player:who,value:a.vertex});checkWin(s);return s}
 if(a.type==='ISLAND_BANK_TRADE'){
  if(!isResource(a.give)||!isResource(a.want)||a.give===a.want||s.bank[a.want]<1)fail('Invalid bank trade');pay(s,p,{[a.give]:marketRate(s,who)});give(s,p,a.want,1);event(s,{key:'trade',player:who,resource:a.want,value:1});return s
 }
 if(a.type==='ISLAND_OFFER'){
  if(s.offer)fail('An offer is open');if(a.target!==null&&(!player(s,a.target)||a.target===who))fail('Invalid recipient');
  const g=normalMap(a.give),w=normalMap(a.want);if(RESOURCES.some(r=>g[r]&&w[r])||!canPay(p,g))fail('Invalid offer');
  s.offer={id:s.nextOfferId++,from:who,target:a.target,give:g,want:w,declined:[]};event(s,{key:'offer',player:who,other:a.target??undefined});return s
 }
 if(a.type==='ISLAND_ACCEPT'||a.type==='ISLAND_DECLINE'){
  const o=s.offer;if(!o||o.id!==a.offerId||who===o.from||(o.target!==null&&o.target!==who)||o.declined.includes(who))return fail('Offer unavailable');
  if(a.type==='ISLAND_DECLINE'){o.declined.push(who);if(o.target!==null||o.declined.length===s.players.length-1)s.offer=null;event(s,{key:'declined',player:who});return s}
  const src=player(s,o.from)!;if(!canPay(p,o.want)||!canPay(src,o.give))fail('Trade no longer affordable');
  for(const r of RESOURCES){src.resources[r]+=o.want[r]-o.give[r];p.resources[r]+=o.give[r]-o.want[r]}
  event(s,{key:'trade',player:o.from,other:who});s.offer=null;return s
 }
 if(a.type==='ISLAND_CANCEL'){if(!s.offer||s.offer.id!==a.offerId||s.offer.from!==who)fail('Offer unavailable');s.offer=null;return s}
 if(a.type==='ISLAND_END'){next(s);return s}
 return fail('Invalid island action')
}
export function legalActions(s:State,who:string){
 const p=player(s,who);
 if(!p||who!==actor(s)||s.phase==='finished')return {outposts:[] as string[],roads:[] as string[],towns:[] as string[],storm:[] as string[]};
 const setupOut=s.phase==='setup-outpost',setupRoad=s.phase==='setup-road',dev=s.phase==='develop';
 return {outposts:setupOut||dev&&canPay(p,COSTS.outpost)?Object.keys(s.island.vertices).filter(id=>possibleOutpost(s,id,who,setupOut)):[],roads:setupRoad||dev&&canPay(p,COSTS.road)?Object.keys(s.island.edges).filter(id=>possibleRoad(s,id,who,setupRoad)):[],towns:dev&&canPay(p,COSTS.town)&&ownedBuildings(s,who,'town').length<4?ownedBuildings(s,who,'outpost').map(([v])=>v):[],storm:s.phase==='storm'?s.island.tiles.filter(t=>t.terrain!=='lagoon'&&t.id!==s.stormTile).map(t=>t.id):[]}
}
export function autoTurn(state:State):State{
 if(state.phase==='finished')return state;
 let s=state;const who=actor(s);
 if(s.phase==='setup-outpost'){const legal=legalActions(s,who).outposts;if(!legal.length)return fail('No setup position');const best=legal.sort((a,b)=>s.island.vertices[b].tiles.length-s.island.vertices[a].tiles.length)[0];s=applyGameAction(s,who,{type:'ISLAND_OUTPOST',vertex:best})}
 if(s.phase==='setup-road'){const e=legalActions(s,who).roads[0];if(!e)return fail('No setup road');return applyGameAction(s,who,{type:'ISLAND_ROAD',edge:e})}
 if(s.phase==='roll')s=applyGameAction(s,who,{type:'ISLAND_ROLL'});
 if(s.phase==='storm')s=applyGameAction(s,who,{type:'ISLAND_STORM',tile:legalActions(s,who).storm[0]});
 if(s.phase==='develop')return applyGameAction(s,who,{type:'ISLAND_END'});return s
}
export function publicGame(s:State,viewer?:string){const p=viewer?player(s,viewer):undefined;return{island:s.island,buildings:s.buildings,roads:s.roads,phase:s.phase,currentPlayer:actor(s),round:s.round,goal:s.goal,maxRounds:s.maxRounds,setupIndex:s.setupIndex,setupTotal:s.setupQueue.length,setupVertex:s.setupVertex,stormTile:s.stormTile,dice:s.dice,bank:s.bank,players:scores(s),resources:p?{...p.resources}:null,tradeRate:p?marketRate(s,p.id):null,offer:s.offer,legal:viewer?legalActions(s,viewer):{outposts:[],roads:[],towns:[],storm:[]},events:s.events,winners:s.winners}}
export type PublicIsland=ReturnType<typeof publicGame>;

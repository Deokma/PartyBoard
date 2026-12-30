import { MAX_PLAYERS } from '../../../protocol/src/index';
/** Seven Horizons: simultaneous original civilization draft. */
export type Material='wood'|'stone'|'metal';
export type Discipline='stars'|'healing'|'craft';
export type Kind='workshop'|'commerce'|'culture'|'science'|'guard';
type Materials=Record<Material,number>;
type Sciences=Record<Discipline,number>;
export interface Card {
 id:string; template:string; era:number; kind:Kind; name:string; en:string; icon:string;
 cost:number; needs:Partial<Materials>; yield?:Material; science?:Discipline;
 coins:number; points:number; guard:number;
}
type Blueprint=Omit<Card,'id'|'era'|'cost'|'coins'|'points'|'guard'> & {base:number};
const blueprints:readonly Blueprint[]=[
 {template:'grove',kind:'workshop',name:'Роща мастеров',en:'Craft grove',icon:'⌁',base:0,needs:{},yield:'wood'},
 {template:'kiln',kind:'workshop',name:'Каменная печь',en:'Stone kiln',icon:'▥',base:0,needs:{},yield:'stone'},
 {template:'forge',kind:'workshop',name:'Медная кузница',en:'Copper forge',icon:'⚒',base:1,needs:{},yield:'metal'},
 {template:'caravan',kind:'commerce',name:'Караванный двор',en:'Caravan court',icon:'◇',base:0,needs:{}},
 {template:'harbor',kind:'commerce',name:'Янтарная пристань',en:'Amber harbor',icon:'⚓',base:1,needs:{wood:1}},
 {template:'festival',kind:'culture',name:'Сад праздников',en:'Festival gardens',icon:'✿',base:1,needs:{stone:1}},
 {template:'theater',kind:'culture',name:'Лунный театр',en:'Moon theater',icon:'☾',base:1,needs:{wood:1,stone:1}},
 {template:'observatory',kind:'science',name:'Небесная карта',en:'Sky map',icon:'✧',base:0,needs:{metal:1},science:'stars'},
 {template:'herbs',kind:'science',name:'Ботанический зал',en:'Herb hall',icon:'❧',base:0,needs:{wood:1},science:'healing'},
 {template:'gears',kind:'science',name:'Дом механизмов',en:'House of gears',icon:'⚙',base:0,needs:{stone:1},science:'craft'},
 {template:'watch',kind:'guard',name:'Морской дозор',en:'Sea watch',icon:'⛨',base:1,needs:{stone:1}},
 {template:'sentinel',kind:'guard',name:'Серебряный бастион',en:'Silver bastion',icon:'♜',base:1,needs:{metal:1}},
];
type Choice={cardId:string; mode:'build'|'salvage'};
export type HorizonAction={type:'HORIZON_CHOOSE';cardId:string;mode:'build'|'salvage'};
export interface Citizen {id:string;coins:number;hand:Card[];built:Card[];choice:Choice|null;expedition:number}
export interface Event {era:number;round:number;player:string;card:Card;mode:Choice['mode'];cost:number;coins:number}
export interface State {draftId:string;players:Citizen[];phase:'draft'|'finished';era:number;round:number;rounds:number;deals:Card[][][];discard:Card[];events:Event[];winners:string[]}
const emptyMaterials=():Materials=>({wood:0,stone:0,metal:0});
const emptySciences=():Sciences=>({stars:0,healing:0,craft:0});
function shuffle<T>(a:T[],random:()=>number){for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function makeDeck(era:number,count:number,random:()=>number):Card[]{
 // Full balanced cycles prevent missing disciplines or factories in small rooms.
 const result:Card[]=[];
 while(result.length<count){
  const cycle=shuffle([...blueprints],random);
  for(const b of cycle){
   const {base,...card}=b;
   result.push({...card,id:'e'+era+'-'+result.length,era,cost:base+(b.kind==='workshop'?0:era-1),
    coins:b.kind==='commerce'?era+2:0,points:b.kind==='culture'?era+2:b.kind==='science'?1:b.kind==='commerce'?1:0,
    guard:b.kind==='guard'?era:0});
   if(result.length===count)break;
  }
 }
 return shuffle(result,random)
}
export function production(p:Citizen):Materials{const result=emptyMaterials();for(const c of p.built)if(c.yield)result[c.yield]++;return result}
export function strength(p:Citizen){return p.built.reduce((total,c)=>total+c.guard,0)}
export function buildCost(p:Citizen,card:Card){const supply=production(p);return card.cost+(Object.keys(card.needs) as Material[]).reduce((n,m)=>n+Math.max(0,(card.needs[m]??0)-supply[m]),0)}
export function score(p:Citizen){
 const printed=p.built.reduce((n,c)=>n+c.points,0), sciences=emptySciences();
 for(const c of p.built)if(c.science)sciences[c.science]++;
 const knowledge=Object.values(sciences).reduce((n,v)=>n+v*v,0)+Math.min(...Object.values(sciences))*3;
 const treasury=Math.floor(p.coins/3), diversity=new Set(p.built.map(c=>c.kind)).size===5?3:0;
 return {printed,knowledge,treasury,expedition:p.expedition,diversity,total:printed+knowledge+treasury+p.expedition+diversity}
}
export function createGame(ids:string[],short=false,random=Math.random):State{
 if(ids.length<2||ids.length>MAX_PLAYERS||new Set(ids).size!==ids.length||ids.some(id=>!id))throw Error('Invalid players');
 const rounds=short?3:4, handSize=rounds+1;
 const deals=Array.from({length:3},(_,i)=>{const deck=makeDeck(i+1,ids.length*handSize,random);return ids.map((_,j)=>deck.slice(j*handSize,(j+1)*handSize))});
 const players=ids.map((id,i):Citizen=>({id,coins:4,hand:deals[0][i],built:[],choice:null,expedition:0}));
 deals[0]=[];
 return {draftId:crypto.randomUUID(),players,phase:'draft',era:1,round:1,rounds,deals,discard:[],events:[],winners:[]}
}
export function actor(s:State){return s.players.find(p=>!p.choice)?.id??s.players[0].id}
function closeEra(s:State){
 const points=s.era*2;
 // Unique neighbors, so two players never get awarded the same contest twice.
 for(let i=0;i<s.players.length;i++){
  const p=s.players[i],neighbors=new Set([(i+1)%s.players.length,(i+s.players.length-1)%s.players.length]);
  for(const j of neighbors){const ours=strength(p),theirs=strength(s.players[j]);if(ours>theirs)p.expedition+=points;}
  s.discard.push(...p.hand);p.hand=[];
 }
 if(s.era===3){
  const sorted=s.players.map(p=>({id:p.id,coins:p.coins,...score(p)})).sort((a,b)=>b.total-a.total||b.coins-a.coins);
  s.winners=sorted.filter(x=>x.total===sorted[0].total&&x.coins===sorted[0].coins).map(x=>x.id);s.phase='finished';return
 }
 s.era++;s.round=1;
 s.players.forEach((p,i)=>{p.hand=s.deals[s.era-1][i];p.choice=null;});
 s.deals[s.era-1]=[];
}
function resolveChoices(s:State){
 for(const p of s.players){
  const choice=p.choice!,i=p.hand.findIndex(c=>c.id===choice.cardId),card=p.hand[i];
  if(!card)throw Error('Invalid stored choice');
  p.hand.splice(i,1);const cost=choice.mode==='build'?buildCost(p,card):0,coins=choice.mode==='build'?card.coins:3;
  p.coins+=coins-cost;
  if(choice.mode==='build')p.built.push(card);else s.discard.push(card);
  s.events.push({era:s.era,round:s.round,player:p.id,card,mode:choice.mode,cost,coins});
  p.choice=null
 }
 s.events=s.events.slice(-60);
 if(s.round===s.rounds){closeEra(s);return}
 const hands=s.players.map(p=>p.hand);
 const direction=s.era%2===1?1:-1;
 s.players.forEach((p,i)=>{p.hand=hands[(i-direction+s.players.length)%s.players.length]});
 s.round++;
}
export function applyGameAction(original:State,who:string,a:HorizonAction):State{
 if(original.phase!=='draft'||a.type!=='HORIZON_CHOOSE'||!['build','salvage'].includes(a.mode))throw Error('Draft unavailable');
 const player=original.players.find(p=>p.id===who);
 if(!player||player.choice)throw Error('Choice already locked or unknown player');
 const card=player.hand.find(c=>c.id===a.cardId);
 if(!card)throw Error('Card not in your hand');
 if(a.mode==='build'&&buildCost(player,card)>player.coins)throw Error('Not enough coins');
 const s=JSON.parse(JSON.stringify(original)) as State;
 s.players.find(p=>p.id===who)!.choice={cardId:a.cardId,mode:a.mode};
 if(s.players.every(p=>p.choice))resolveChoices(s);
 return s
}
export function autoTurn(s:State){
 if(s.phase==='finished')return s;
 const p=s.players.find(p=>!p.choice)!;
 const affordable=p.hand.filter(c=>buildCost(p,c)<=p.coins).sort((a,b)=>buildCost(p,a)-buildCost(p,b)||b.points-a.points);
 return applyGameAction(s,p.id,{type:'HORIZON_CHOOSE',cardId:(affordable[0]??p.hand[0]).id,mode:affordable.length?'build':'salvage'})
}
/** A shared draft timer belongs to the round, not to each remaining player. */
export function autoRound(s:State):State{
 const era=s.era,round=s.round,limit=s.players.length;
 for(let i=0;i<limit&&s.phase==='draft'&&s.era===era&&s.round===round;i++)s=autoTurn(s);
 return s
}
export function publicGame(s:State,viewer?:string){
 const me=s.players.find(p=>p.id===viewer);
 return {draftId:s.draftId,phase:s.phase,era:s.era,round:s.round,rounds:s.rounds,direction:s.era%2===1?'left':'right',winners:s.winners,
  players:s.players.map(p=>({id:p.id,coins:p.coins,built:p.built,ready:!!p.choice,handCount:p.hand.length,production:production(p),strength:strength(p),score:score(p)})),
  events:s.events,private:me?{choice:me.choice,hand:me.hand.map(c=>({...c,buildCost:buildCost(me,c),canBuild:!me.choice&&buildCost(me,c)<=me.coins}))}:null}
}

export type PublicHorizon=ReturnType<typeof publicGame>;

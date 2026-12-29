import { MAX_PLAYERS } from '../../../protocol/src/index';
/** Crown & Conspiracy — an original secret-role city-building game. */
export type RoleId='whisperer'|'regent'|'scribe'|'broker'|'mason'|'wright'|'watchman'|'factor'|'patron';
export type DistrictKind='market'|'culture'|'guard'|'civic';
export const ROLES:readonly {id:RoleId;rank:number;name:string;en:string;effect:string;effectEn:string;icon:string}[]=[
 {id:'whisperer',rank:1,name:'Шептун',en:'Whisperer',effect:'Назовите позднюю роль: когда её владелец откроется, заберите до двух его монет.',effectEn:'Name a later role. When its owner is revealed, take up to two of their coins.',icon:'◈'},
 {id:'regent',rank:2,name:'Регент',en:'Regent',effect:'Получите монету и начните выбор ролей в следующем раунде.',effectEn:'Gain one coin and lead the next role draft.',icon:'♛'},
 {id:'scribe',rank:3,name:'Летописец',en:'Chronicler',effect:'Возьмите один дополнительный чертёж перед доходом.',effectEn:'Draw one extra blueprint before income.',icon:'✎'},
 {id:'broker',rank:4,name:'Купец',en:'Broker',effect:'Получите две дополнительные монеты.',effectEn:'Gain two extra coins.',icon:'◉'},
 {id:'mason',rank:5,name:'Зодчий',en:'Mason',effect:'Можно построить два квартала за этот ход.',effectEn:'Build up to two districts this turn.',icon:'▥'},
 {id:'wright',rank:6,name:'Мастер',en:'Wright',effect:'Первый квартал стоит на одну монету дешевле.',effectEn:'Your first district costs one coin less.',icon:'⚒'},
 {id:'watchman',rank:7,name:'Смотритель',en:'Watchman',effect:'Получите по монете за каждый свой охранный квартал (минимум одну).',effectEn:'Gain one coin per guard district you own, at least one.',icon:'⛨'},
 {id:'factor',rank:8,name:'Казначей',en:'Factor',effect:'Получите по монете за торговый квартал (от одной до трёх).',effectEn:'Gain one coin per market district, at least one and at most three.',icon:'◆'},
 {id:'patron',rank:9,name:'Покровитель',en:'Patron',effect:'Получите монету и дополнительный чертёж.',effectEn:'Gain one coin and draw one extra blueprint.',icon:'✿'},
];
export type District={id:string;template:string;name:string;en:string;kind:DistrictKind;cost:number;points:number;icon:string};
const districts:readonly Omit<District,'id'>[]=[
 {template:'bakers',name:'Пекарский ряд',en:'Bakery row',kind:'market',cost:1,points:1,icon:'♨'},
 {template:'cloth',name:'Ткацкий двор',en:'Weavers’ court',kind:'market',cost:2,points:2,icon:'◇'},
 {template:'harbour',name:'Портовая биржа',en:'Harbour exchange',kind:'market',cost:4,points:4,icon:'⚓'},
 {template:'archive',name:'Архив хроник',en:'Chronicle archive',kind:'culture',cost:1,points:1,icon:'✎'},
 {template:'gallery',name:'Дом художников',en:'Artists’ house',kind:'culture',cost:2,points:2,icon:'✿'},
 {template:'observatory',name:'Обсерватория',en:'Observatory',kind:'culture',cost:4,points:4,icon:'✧'},
 {template:'lookout',name:'Дозорная башня',en:'Lookout tower',kind:'guard',cost:1,points:1,icon:'▥'},
 {template:'armory',name:'Караульная мастерская',en:'Watch workshop',kind:'guard',cost:3,points:3,icon:'⛨'},
 {template:'citadel',name:'Звёздный бастион',en:'Star bastion',kind:'guard',cost:4,points:4,icon:'✦'},
 {template:'fountain',name:'Колодезная площадь',en:'Well square',kind:'civic',cost:1,points:1,icon:'◉'},
 {template:'hall',name:'Совет ремесленников',en:'Guild hall',kind:'civic',cost:3,points:3,icon:'◆'},
 {template:'palace',name:'Лунная резиденция',en:'Moon residence',kind:'civic',cost:5,points:5,icon:'♛'},
];
type Citizen={id:string;coins:number;hand:District[];built:District[];role:RoleId|null;revealed:boolean};
export type Phase='draft'|'mark'|'income'|'build'|'finished';
export type CourtEvent={key:'drafted'|'revealed'|'levy'|'marked'|'coins'|'blueprints'|'built'|'round'|'end';player?:string;role?:RoleId;district?:District;amount?:number;other?:string;round:number};
export interface State{players:Citizen[];phase:Phase;round:number;goal:number;maxRounds:number;leader:string;nextLeader:string;queue:string[];active:number;available:RoleId[];deck:District[];discard:District[];mark:{role:RoleId;player:string}|null;builds:number;firstCompleted:string|null;events:CourtEvent[];winners:string[]}
export type CourtAction={type:'COURT_DRAFT';role:RoleId}|{type:'COURT_MARK';role:RoleId|null}|{type:'COURT_INCOME';choice:'coins'|'blueprints'}|{type:'COURT_DISCARD';cardId:string}|{type:'COURT_BUILD';cardId:string}|{type:'COURT_END'};
const roleRank=(r:RoleId)=>ROLES.find(x=>x.id===r)!.rank;
const find=(s:State,id:string)=>s.players.find(p=>p.id===id)!;
const fail=(message:string):never=>{throw Error(message)};
function shuffle<T>(a:T[],random:()=>number){for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function event(s:State,e:Omit<CourtEvent,'round'>){s.events.push({...e,round:s.round});s.events=s.events.slice(-20)}
function draw(s:State,p:Citizen,count:number){let actual=0;for(let i=0;i<count&&p.hand.length<7;i++){if(!s.deck.length)s.deck=shuffle(s.discard.splice(0),Math.random);const c=s.deck.pop();if(!c)break;p.hand.push(c);actual++}return actual}
export function actor(s:State):string{return s.queue[s.active]??s.players[0].id}
const rolePool=(s:State)=>ROLES.filter(r=>s.players.length>5||r.rank<=7);
function startRound(s:State,random=Math.random){
 s.phase='draft';s.active=0;s.builds=0;s.mark=null;
 s.leader=s.nextLeader;
 const i=s.players.findIndex(p=>p.id===s.leader);
 s.nextLeader=s.players[(i+1)%s.players.length].id;
 s.queue=[...s.players.slice(i),...s.players.slice(0,i)].map(p=>p.id);
 for(const p of s.players){p.role=null;p.revealed=false}
 // One unshown role is removed, even when there are only two players.
 s.available=shuffle(rolePool(s).map(r=>r.id),random).slice(1).sort((a,b)=>roleRank(a)-roleRank(b));
 event(s,{key:'round'});
}
export function createGame(ids:string[],short=false,random=Math.random):State{
 if(ids.length<2||ids.length>MAX_PLAYERS||new Set(ids).size!==ids.length||ids.some(id=>!id))fail('Invalid players');
 const players:Citizen[]=ids.map(id=>({id,coins:2,hand:[],built:[],role:null,revealed:false}));
 const s:State={players,phase:'draft',round:1,goal:short?4:6,maxRounds:short?8:12,leader:ids[0],nextLeader:ids[0],queue:[],active:0,available:[],deck:shuffle(districts.flatMap(c=>Array.from({length:ids.length>5?8:4},(_,i)=>({...c,id:c.template+'-'+i}))),random),discard:[],mark:null,builds:0,firstCompleted:null,events:[],winners:[]};
 for(const p of players)draw(s,p,3);startRound(s,random);return s
}
export function score(s:State,p:Citizen){const city=p.built.reduce((n,c)=>n+c.points,0),diversity=new Set(p.built.map(c=>c.kind)).size===4?3:0,first=p.id===s.firstCompleted?2:0;return {city,diversity,first,total:city+diversity+first,coins:p.coins}}
function finish(s:State){
 const ranked=s.players.map(p=>({id:p.id,...score(s,p)})).sort((a,b)=>b.total-a.total||b.coins-a.coins);
 s.winners=ranked.filter(r=>r.total===ranked[0].total&&r.coins===ranked[0].coins).map(r=>r.id);s.phase='finished';event(s,{key:'end'});
}
function startAction(s:State){
 const p=find(s,actor(s)),r=p.role!;p.revealed=true;s.builds=0;event(s,{key:'revealed',player:p.id,role:r});
 if(s.mark?.role===r&&s.mark.player!==p.id){const amount=Math.min(2,p.coins);p.coins-=amount;find(s,s.mark.player).coins+=amount;event(s,{key:'levy',player:s.mark.player,other:p.id,amount});s.mark=null}
 if(r==='regent'){p.coins++;s.nextLeader=p.id;event(s,{key:'coins',player:p.id,amount:1})}
 if(r==='scribe'){const amount=draw(s,p,1);event(s,{key:'blueprints',player:p.id,amount})}
 if(r==='broker'){p.coins+=2;event(s,{key:'coins',player:p.id,amount:2})}
 if(r==='watchman'){const amount=Math.max(1,p.built.filter(c=>c.kind==='guard').length);p.coins+=amount;event(s,{key:'coins',player:p.id,amount})}
 if(r==='factor'){const amount=Math.min(3,Math.max(1,p.built.filter(c=>c.kind==='market').length));p.coins+=amount;event(s,{key:'coins',player:p.id,amount})}
 if(r==='patron'){p.coins++;event(s,{key:'coins',player:p.id,amount:1});const amount=draw(s,p,1);event(s,{key:'blueprints',player:p.id,amount})}
 s.phase=r==='whisperer'?'mark':'income';
}
function next(s:State){
 s.active++;if(s.active<s.queue.length){startAction(s);return}
 if(s.firstCompleted||s.round>=s.maxRounds){finish(s);return}
 s.round++;startRound(s)
}
export function buildCost(p:Citizen,c:District,s:State){return Math.max(0,c.cost-(p.role==='wright'&&s.builds===0?1:0))}
const limit=(p:Citizen)=>p.role==='mason'?2:1;
function legalBuilds(s:State,p:Citizen){return s.phase==='build'&&s.builds<limit(p)?p.hand.filter(c=>!p.built.some(b=>b.template===c.template)&&buildCost(p,c,s)<=p.coins):[]}
export function applyGameAction(original:State,who:string,a:CourtAction):State{
 if(original.phase==='finished'||actor(original)!==who)fail('Not your turn');
 const s=JSON.parse(JSON.stringify(original)) as State,p=find(s,who);
 if(s.phase==='draft'&&a.type==='COURT_DRAFT'){
  const i=s.available.indexOf(a.role);if(i<0)fail('Role unavailable');p.role=a.role;s.available.splice(i,1);
  // The log shows the choice happened, never which role was chosen.
  event(s,{key:'drafted',player:who});s.active++;
  if(s.active===s.queue.length){s.queue=s.players.slice().sort((a,b)=>roleRank(a.role!)-roleRank(b.role!)).map(x=>x.id);s.active=0;s.available=[];startAction(s)}
  return s
 }
 if(s.phase==='mark'&&a.type==='COURT_MARK'){
  if(a.role!==null){if(!rolePool(s).some(r=>r.id===a.role&&r.rank>1))fail('Invalid target');s.mark={role:a.role,player:who};event(s,{key:'marked',player:who,role:a.role})}
  s.phase='income';return s
 }
 if(s.phase==='income'&&a.type==='COURT_DISCARD'){
  if(p.hand.length!==7)fail('Hand is not full');
  const i=p.hand.findIndex(c=>c.id===a.cardId);if(i<0)fail('Card not in hand');
  s.discard.push(...p.hand.splice(i,1));return s
 }
 if(s.phase==='income'&&a.type==='COURT_INCOME'){
  if(a.choice==='coins'){p.coins+=2;event(s,{key:'coins',player:who,amount:2})}
  else if(a.choice==='blueprints'){if(p.hand.length>=7||(!s.deck.length&&!s.discard.length))fail('Cannot draw blueprints');event(s,{key:'blueprints',player:who,amount:draw(s,p,2)})}
  else fail('Invalid income');
  s.phase='build';if(!legalBuilds(s,p).length)next(s);return s
 }
 if(s.phase==='build'&&a.type==='COURT_BUILD'){
  const c=legalBuilds(s,p).find(c=>c.id===a.cardId);if(!c)return fail('Cannot build district');
  p.coins-=buildCost(p,c,s);p.built.push(c);p.hand.splice(p.hand.findIndex(x=>x.id===c.id),1);s.builds++;event(s,{key:'built',player:who,district:c});
  if(p.built.length>=s.goal&&!s.firstCompleted)s.firstCompleted=who;
  if(s.builds>=limit(p)||!legalBuilds(s,p).length)next(s);return s
 }
 if(s.phase==='build'&&a.type==='COURT_END'){next(s);return s}
 return fail('Illegal court action')
}
export function autoTurn(state:State):State{
 if(state.phase==='finished')return state;
 const start=actor(state);let s=state;
 for(let i=0;i<5&&s.phase!=='finished'&&actor(s)===start;i++){
  const p=find(s,start);
  if(s.phase==='draft'){s=applyGameAction(s,start,{type:'COURT_DRAFT',role:s.available[0]});break}
  if(s.phase==='mark')s=applyGameAction(s,start,{type:'COURT_MARK',role:null});
  else if(s.phase==='income'&&p.hand.length===7&&!p.hand.some(c=>!p.built.some(b=>b.template===c.template)))s=applyGameAction(s,start,{type:'COURT_DISCARD',cardId:p.hand[0].id});
  else if(s.phase==='income')s=applyGameAction(s,start,{type:'COURT_INCOME',choice:(p.hand.length===0||!p.hand.some(c=>!p.built.some(b=>b.template===c.template)))&&p.hand.length<7&&(s.deck.length||s.discard.length)?'blueprints':'coins'});
  else if(s.phase==='build'){const c=legalBuilds(s,p).sort((a,b)=>buildCost(p,a,s)-buildCost(p,b,s))[0];s=applyGameAction(s,start,c?{type:'COURT_BUILD',cardId:c.id}:{type:'COURT_END'})}
 }
 return s
}
export function publicGame(s:State,viewer?:string){
 const p=s.players.find(p=>p.id===viewer),active=actor(s);
 return {phase:s.phase,round:s.round,goal:s.goal,maxRounds:s.maxRounds,currentPlayer:active,leader:s.leader,firstCompleted:s.firstCompleted,players:s.players.map(x=>({id:x.id,coins:x.coins,built:x.built,handCount:x.hand.length,role:x.revealed?x.role:null,chosen:x.role!==null,score:score(s,x)})),myRole:p?.role??null,hand:p?.hand??[],availableRoles:s.phase==='draft'&&active===viewer?[...s.available]:[],markTargets:s.phase==='mark'&&active===viewer?rolePool(s).filter(r=>r.rank>1).map(r=>r.id):[],canDiscard:Boolean(p&&active===viewer&&s.phase==="income"&&p.hand.length===7),canDraw:Boolean(p&&active===viewer&&s.phase==='income'&&p.hand.length<7&&(s.deck.length||s.discard.length)),legalBuilds:p&&active===viewer?legalBuilds(s,p).map(c=>({id:c.id,cost:buildCost(p,c,s)})):[],remainingBuilds:p&&active===viewer&&s.phase==='build'?limit(p)-s.builds:0,events:s.events,winners:s.winners,deckCount:s.deck.length}
}
export type PublicCourt=ReturnType<typeof publicGame>;

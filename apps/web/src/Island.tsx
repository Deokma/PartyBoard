import {useEffect,useRef,useState} from 'react';
import {copy,type Copy} from './i18n';
import {PlayerToken,hex} from './screens';
import type {RoomState,Session,RoomAction} from './network';
import {RESOURCES,COSTS,type Resource,type Resources,type PublicIsland} from '../../../packages/games/island-traders/src/index';
import {IslandBoard,ResourceGlyph,resourceInfo,resourceLabel,type BuildMode} from './IslandBoard';
import {IslandDisplay} from './IslandDisplay';
import './island.css';
export {IslandPreview} from './IslandBoard';

function ResourceIcon({r}:{r:Resource}){const info=resourceInfo[r];return <span className="resource-icon" style={{backgroundColor:info.fill}} aria-hidden="true"><ResourceGlyph terrain={r}/></span>}
const phaseNames={ru:{'setup-outpost':'Выберите место поселения','setup-road':'Проложите дорогу',roll:'Бросьте кости',storm:'Переместите шторм',develop:'Стройте и торгуйте',finished:'Итоги острова'},en:{'setup-outpost':'Choose an outpost location','setup-road':'Connect a road',roll:'Roll the dice',storm:'Move the storm',develop:'Build and trade',finished:'Island results'}};
const names={ru:{outposts:'Поселение',roads:'Дорога',towns:'Город',storm:'Шторм'},en:{outposts:'Outpost',roads:'Road',towns:'Town',storm:'Storm'}};

function Amounts({map,ru,bank=false}:{map:Partial<Resources>;ru:boolean;bank?:boolean}){
 return <span className="resource-amounts">
   {RESOURCES.filter(r=>bank||(map[r]??0)>0).map(r=>
     <span key={r} title={resourceLabel(r,ru)} aria-label={resourceLabel(r,ru)+' '+map[r]}>
       <ResourceIcon r={r}/><b key={map[r]}>{map[r]}</b>
     </span>
   )}
 </span>
}

function Dice({values}:{values:[number,number]}) {
 return <div className="island-dice" aria-label={values.join(' + ')+' = '+(values[0]+values[1])}>
  {values.map((n,i)=><span key={i} aria-hidden="true">
   <svg viewBox="0 0 32 32" fill="currentColor">
     {n%2===1&&<circle cx="16" cy="16" r={n===1?4:3}/>}
     {n>1&&<><circle cx="8" cy="8" r="3"/><circle cx="24" cy="24" r="3"/></>}
     {n>3&&<><circle cx="24" cy="8" r="3"/><circle cx="8" cy="24" r="3"/></>}
     {n===6&&<><circle cx="8" cy="16" r="3"/><circle cx="24" cy="16" r="3"/></>}
   </svg>
  </span>)}
  <strong className="island-dice-total">{values[0]+values[1]}</strong>
 </div>;
}

function TideClock({deadline,suffix}:{deadline:number;suffix:string}){
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{
   setNow(Date.now());
   const timer=setInterval(()=>setNow(Date.now()),500);
   return ()=>clearInterval(timer);
 },[deadline]);
 const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
 return <time className={seconds<=10?'urgent':''}>{seconds}{suffix}</time>;
}

function Sail(){
 return <svg className="island-sail-mark" viewBox="0 0 64 64" aria-hidden="true">
   <path d="M31 10v35M14 24v21" stroke="#674a37" strokeWidth="2.5"/>
   <path d="M32 9 50 13 32 17Z" fill="#ed633e"/>
   <path d="M28 11Q12 23 14 41h14Z" fill="#fff9dc"/>
   <path d="M27 12 16 41h12Z" fill="#f3ce8e"/>
   <path d="M34 16q15 9 23 22l-22 4Z" fill="#fff9dc"/>
   <path d="m5 43 23 3 31-6-10 13-27 4L9 52Z" fill="#c14c32"/>
   <path d="M4 42q22 9 56-3" stroke="#ffe59c" strokeWidth="3" fill="none"/>
   <path d="M1 54q6-5 16 0t16 0 16 0 14 0v5q-5 4-14 0t-16 0-16 0-16 0Z" fill="#5ed5ca"/>
 </svg>;
}

export function IslandMatch({t,state,session,available,send,exit}:{t:Copy;state:RoomState<PublicIsland>;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void}){
 const g=state.game!,ru=t===copy.ru,host=session.role==='host',lang=ru?'ru':'en',tr=(r:string,e:string)=>ru?r:e;
 const me=g.players.find(p=>p.id===session.id),turn=!host&&g.currentPlayer===session.id&&state.status==='IN_GAME',ready=turn&&available&&!state.paused;
 const [mode,setMode]=useState<Exclude<BuildMode,'storm'>|null>(null);
 const [selected,setSelected]=useState<string|null>(null),[tradeTab,setTradeTab]=useState<'bank'|'player'|null>(null);
 const [give,setGive]=useState<Resource>('wood'),[want,setWant]=useState<Resource>('clay'),[qty,setQty]=useState(1),[receive,setReceive]=useState(1),[target,setTarget]=useState('all');
 const spotStrip=useRef<HTMLDivElement>(null);
 const [results,setResults]=useState(false);
 const finished=g.phase==='finished';
 const mandatory=g.phase==='setup-outpost'||g.phase==='setup-road'||g.phase==='storm';
 const placing=turn&&g.phase==='develop'&&mode!==null&&g.legal[mode].length>0;
 const effective:BuildMode=g.phase==='setup-outpost'?'outposts':g.phase==='storm'?'storm':
   g.phase==='develop'&&mode?mode:'roads';
 const legal=ready&&(mandatory||placing)?g.legal[effective]:[];
 useEffect(()=>{setMode(null);setSelected(null);setTradeTab(null)},[g.currentPlayer,g.phase]);
 useEffect(()=>{setResults(finished)},[finished]);
 useEffect(()=>{if(mode&&!g.legal[mode].length)setMode(null)},[mode,g.legal]);
 useEffect(()=>{if(selected&&!legal.includes(selected))setSelected(null)},[selected,legal]);
 useEffect(()=>{const strip=spotStrip.current,button=strip?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');if(!strip||!button)return;const a=button.getBoundingClientRect(),b=strip.getBoundingClientRect();if(a.left<b.left)strip.scrollLeft+=a.left-b.left;if(a.right>b.right)strip.scrollLeft+=a.right-b.right},[selected]);
 const chosenTiles=selected?(effective==='roads'?g.island.edges[selected]?.tiles:effective==='storm'?[selected]:g.island.vertices[selected]?.tiles)??[]:[];
 const selectedTerrains=chosenTiles.map(id=>g.island.tiles.find(t=>t.id===id)).filter(t=>t!==undefined);
 const selectedCoastal=selected&&(effective==='outposts'||effective==='towns')&&g.island.vertices[selected]?.coastal;
 const bankRate=g.tradeRate??4, myResources=g.resources;
 const selectionDetails=selected&&legal.includes(selected)&&<div className="island-choice" data-testid="island-selection-details">
    <div><b>{tr('Позиция','Position')} {legal.indexOf(selected)+1}</b>
      {selectedCoastal&&<small>{tr('Побережье','Coastal')}{' · '}{effective==='towns'?2:Math.min(bankRate,3)}:1</small>}
    </div>
    <div className="island-choice-tiles">
      {selectedTerrains.map(tile=><span key={tile.id} title={resourceInfo[tile.terrain][lang]}>
        <span className="resource-icon" style={{backgroundColor:resourceInfo[tile.terrain].fill}}><ResourceGlyph terrain={tile.terrain}/></span>
        <b>{tile.number??'—'}</b>
      </span>)}
    </div>
 </div>;
 const legend=<div className="island-legend" aria-label={tr('Обозначения ресурсов','Resource legend')}>{RESOURCES.map(r=><span key={r}><ResourceIcon r={r}/><small>{resourceLabel(r,ru)}</small></span>)}</div>;
 const name=(id?:string)=>state.players.find(p=>p.id===id)?.nickname??'—';
 const colors=Object.fromEntries(state.players.map(p=>[p.id,hex(p.color)]));
 const winner=g.winners.map(name).join(' · ');
 const reset=()=>{if(confirm(t.resetConfirm))send({type:'RESET'})};
 const confirmPosition=()=>{if(!selected||!legal.includes(selected))return;const a:RoomAction=effective==='roads'?{type:'ISLAND_ROAD',edge:selected}:effective==='towns'?{type:'ISLAND_TOWN',vertex:selected}:effective==='storm'?{type:'ISLAND_STORM',tile:selected}:{type:'ISLAND_OUTPOST',vertex:selected};if(send(a)){setSelected(null);setMode(null)}};
 const eventText=(e:PublicIsland['events'][number])=>{const p=name(e.player);switch(e.key){case 'setup':case 'outpost':return p+tr(' основал поселение',' founded an outpost');case 'road':return p+tr(' проложил дорогу',' laid a road');case 'town':return p+tr(' улучшил поселение',' upgraded a town');case 'roll':return p+tr(' выбросил ',' rolled ')+e.value;case 'storm':return p+tr(' переместил шторм',' moved the storm');case 'production':return p+' +'+e.value+' '+(e.resource?resourceLabel(e.resource,ru):'');case 'shortage':return tr('В банке не хватает: ','Bank shortage: ')+(e.resource?resourceLabel(e.resource,ru):'');case 'trade':return p+tr(' совершил обмен',' traded')+(e.other?' · '+name(e.other):'');case 'offer':return p+tr(' предложил обмен',' offered a trade');case 'declined':return p+tr(' отказался от сделки',' declined the trade');case 'turn':return tr('Ход ','Turn: ')+p;case 'finished':return tr('Партия завершена','Match finished')}};
 const o=g.offer,canRespond=!host&&available&&!state.paused&&state.status==='IN_GAME'&&o&&o.from!==session.id&&(o.target===null||o.target===session.id)&&!o.declined.includes(session.id);
 const canAccept=canRespond&&g.resources&&RESOURCES.every(r=>g.resources![r]>=o!.want[r]);
 const offerView=o&&<section className="parchment island-offer" data-testid="island-offer" aria-live="polite">
   <h3>{tr('Торговое предложение','Trade offer')}</h3>
   <p>{name(o.from)} → {o.target?name(o.target):tr('Все игроки','Everyone')}</p>
   <div className="trade-exchange">
     <div><small>{tr('Отдаёт','Offers')}</small><Amounts map={o.give} ru={ru}/></div>
     <b>⇄</b>
     <div><small>{tr('Просит','Wants')}</small><Amounts map={o.want} ru={ru}/></div>
   </div>
   {canRespond&&<>
     {!canAccept&&<p role="status">{tr('Не хватает ресурсов для обмена.','Not enough resources for this trade.')}</p>}
     <div className="island-controls-row">
       <button className="primary" data-testid="island-accept" disabled={!canAccept} onClick={()=>send({type:'ISLAND_ACCEPT',offerId:o.id})}>{tr('Принять','Accept')}</button>
       <button className="secondary" data-testid="island-decline" onClick={()=>send({type:'ISLAND_DECLINE',offerId:o.id})}>{tr('Отказаться','Decline')}</button>
     </div>
   </>}
   {ready&&o.from===session.id&&<button className="secondary big" data-testid="island-cancel" onClick={()=>send({type:'ISLAND_CANCEL',offerId:o.id})}>{tr('Отменить','Cancel')}</button>}
 </section>;
 const resourceSelect=(v:Resource,set:(r:Resource)=>void,label:string)=><label>{label}<select value={v} onChange={e=>set(e.target.value as Resource)}>{RESOURCES.map(r=><option key={r} value={r}>{resourceLabel(r,ru)}</option>)}</select></label>;
 const active=state.players.find(p=>p.id===g.currentPlayer);
 const self=state.players.find(p=>p.id===session.id);
 const setup=g.phase.startsWith('setup');
 const stage=setup?tr('Основание','Setup')+' '+Math.min(g.setupIndex+1,g.setupTotal)+'/'+g.setupTotal:tr('Раунд','Round')+' '+g.round+'/'+g.maxRounds;
 const trade=turn&&g.phase==='develop'&&tradeTab!==null;
 const tradeShortcuts=<div className="island-trade-tabs">
    <button className="secondary" data-testid="island-trade-bank-tab" aria-pressed={tradeTab==='bank'}
      onClick={()=>{setSelected(null);setTradeTab(tradeTab==='bank'?null:'bank')}}>
      {tr('Банк','Bank')} · {bankRate}:1
    </button>
    <button className="secondary" data-testid="island-trade-player-tab" aria-pressed={tradeTab==='player'} disabled={Boolean(o)}
      onClick={()=>{setSelected(null);setTradeTab(tradeTab==='player'?null:'player')}}>
      {tr('Обмен с игроками','Player trade')}
    </button>
 </div>;
 const showMap=!trade;
 // Return to the board after a public offer becomes visible. The server remains
 // authoritative about recipients, balances and whether the trade was accepted.
 useEffect(()=>{if(o?.from===session.id)setTradeTab(null)},[o?.id,o?.from,session.id]);
 return <main className={'island-match '+(host?'island-host':'island-phone')} data-phase={g.phase}>
   <header className="island-heading">
     {host&&<Sail/>}
     <div className="island-title">
       <span className="eyebrow">Island Traders · {state.code}</span>
       <h1 data-testid="game-status" aria-live="polite">{state.paused?t.paused:trade?tr('Торговля','Trade'):placing?names[lang][effective]:!host&&g.phase==='develop'?tr('Развитие','Develop'):phaseNames[lang][g.phase]}</h1>
     </div>
     <div className="island-turn">
       {active&&<PlayerToken p={active}/>}
       <div><b data-testid="current-player" title={name(g.currentPlayer)}>{name(g.currentPlayer)}</b><small>{stage}</small></div>
       {state.deadline&&!state.paused&&<TideClock deadline={state.deadline} suffix={tr('с','s')}/>}
     </div>
     {g.dice&&<Dice values={g.dice}/>}
     <div className="island-heading-actions">
       {finished&&!results&&<button className="secondary" onClick={()=>setResults(true)}>{t.results}</button>}
       {host&&<>
         {!finished&&<button className="secondary" onClick={()=>send({type:state.paused?'RESUME':'PAUSE'})}>{state.paused?t.resume:t.pause}</button>}
         <button className="text-button" onClick={reset}>{t.reset}</button>
       </>}
       <button className="text-button island-leave" onClick={exit} aria-label={t.leave} title={t.leave}>×</button>
     </div>
   </header>
   {host?<div className="island-host-grid">
     <div className="island-board-frame">
       <IslandDisplay game={g} colors={colors} ru={ru} paused={state.paused||finished}/>
       {legend}
     </div>
     <aside className="island-right">
       <section className="parchment island-standings">
         <h2>{t.players} <small>{g.goal} {tr('очков до победы','points to win')}</small></h2>
         {g.players.map(p=>{
           const pp=state.players.find(x=>x.id===p.id);
           return <div className={'island-standing '+(g.currentPlayer===p.id&&!finished?'active':'')} key={p.id}>
             {pp&&<PlayerToken p={pp}/>}
             <div>
               <strong title={name(p.id)}>{name(p.id)}</strong>
               <small>{tr('Ресурсов','Resources')} {p.resources} · {tr('Сеть','Network')} {p.network}{p.bonus?' +2':''}</small>
             </div>
             <b key={p.total}>{p.total}</b>
           </div>
         })}
         <div className="bank-stock"><h3>{tr('Банк','Bank')}</h3><Amounts map={g.bank} ru={ru} bank/></div>
       </section>
       {offerView}
       <section className="parchment island-history">
         <h2>{tr('Судовой журнал','Ship’s log')}</h2>
         <div>{g.events.slice().reverse().map((e,i)=><p key={i}>
           <span className="island-event-dot" style={{backgroundColor:e.player?colors[e.player]:undefined}}/>
           {eventText(e)}
         </p>)}</div>
       </section>
     </aside>
   </div>:<>
     <section className="parchment island-cargo">
       <div className="island-personal">
         {self&&<PlayerToken p={self}/>}
         <b title={name(session.id)}>{name(session.id)}</b>
         <small>{t.score} <b key={me?.total}>{me?.total}/{g.goal}</b></small>
         <small>{tr('Сеть','Network')} <b>{me?.network}</b></small>
       </div>
       <section className="island-resources" aria-label={tr('Мои ресурсы','My resources')}>
         {RESOURCES.map(r=><span key={r} data-testid={'island-resource-'+r}>
           <ResourceIcon r={r}/><b key={g.resources?.[r]}>{g.resources?.[r]??0}</b><small>{resourceLabel(r,ru)}</small>
         </span>)}
       </section>
     </section>
     {showMap&&<div className="island-board-frame island-mobile-map">
       <IslandBoard game={g} colors={colors} mode={ready&&legal.length?effective:undefined} selected={selected} onSelect={ready?setSelected:undefined} ru={ru}/>
     </div>}
     {offerView}
     {ready&&!finished&&<section className="parchment island-action">
       {g.phase==='roll'&&<button className="primary big" data-testid="island-roll" onClick={()=>send({type:'ISLAND_ROLL'})}>
         <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="23" height="23" aria-hidden="true">
           <rect x="3" y="3" width="18" height="18" rx="4"/><path strokeWidth="3" strokeLinecap="round" d="M8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1"/>
         </svg>
         {tr('Бросить кости','Roll dice')}
       </button>}
       {g.phase==='develop'&&!trade&&!placing&&<div className="island-build-buttons">
         {(['roads','outposts','towns'] as const).map(m=>{
          const enabled=g.legal[m].length>0;
          return <button key={m} type="button" data-testid={'island-mode-'+m}
              onClick={()=>{setMode(m);setSelected(null)}} disabled={!enabled}>
            <strong>{names[lang][m]}</strong>
            <Amounts map={COSTS[m==='roads'?'road':m==='outposts'?'outpost':'town']} ru={ru}/>
            <span>{enabled?tr('Мест','Spots')+' · '+g.legal[m].length:tr('Недоступно','Unavailable')}</span>
          </button>
         })}
       </div>}
       {legal.length>0&&!trade&&<>
         <div className="island-position-nav">
           <button type="button" className="secondary" aria-label={tr('Предыдущая позиция','Previous position')} onClick={()=>setSelected(legal[selected===null?legal.length-1:(legal.indexOf(selected)+legal.length-1)%legal.length])}>‹</button>
           <div className="island-spots" ref={spotStrip}>
             {legal.map((id,i)=><button type="button" key={id} data-testid={'island-position-'+i} className={selected===id?'selected':''} aria-pressed={selected===id} onClick={()=>setSelected(id)}>{i+1}</button>)}
           </div>
           <button type="button" className="secondary" aria-label={tr('Следующая позиция','Next position')} onClick={()=>setSelected(legal[(legal.indexOf(selected??'')+1)%legal.length])}>›</button>
         </div>
         {selectionDetails||<p className="island-map-help">{tr('Выберите номер на карте или в списке.','Select a marker on the map or its number.')}</p>}
         <div className={placing?"island-place-actions":"island-confirm-action"}>
           {placing&&<button className="secondary" data-testid="island-cancel-position" onClick={()=>{setMode(null);setSelected(null)}}>{t.back}</button>}
           <button className="primary big" data-testid="island-confirm-position" disabled={!selected||!legal.includes(selected)} onClick={confirmPosition}>
           {effective==='storm'?tr('Переместить шторм','Move storm'):effective==='roads'?tr('Проложить дорогу','Build road'):effective==='towns'?tr('Построить город','Build town'):tr('Основать поселение','Build outpost')}
           </button>
         </div>
       </>}
       {g.phase==='develop'&&!placing&&tradeShortcuts}
 {g.phase==='develop'&&tradeTab&&<div className="parchment island-trade-form"><button type="button" className="island-trade-back" onClick={()=>setTradeTab(null)}>← {tr('К карте','Back to map')}</button><h3>{tradeTab==='bank'?tr('Обмен с банком','Bank trade'):tr('Предложить обмен','Offer trade')}</h3><div className="island-controls-row">{resourceSelect(give,setGive,tr('Отдаю','Give'))}{resourceSelect(want,setWant,tr('Получаю','Receive'))}</div><div className="island-trade-summary"><div><small>{tr('Вы отдаёте','You give')}</small><Amounts map={{[give]:tradeTab==='bank'?bankRate:qty}} ru={ru}/><small>{tr('У вас','You have')}: {myResources?.[give]??0}</small></div><b>⇄</b><div><small>{tr('Вы получите','You receive')}</small><Amounts map={{[want]:tradeTab==='bank'?1:receive}} ru={ru}/>{tradeTab==='bank'&&<small>{tr('В банке','In bank')}: {g.bank[want]}</small>}</div></div>{give===want&&<p role="status">{tr('Выберите разные ресурсы.','Choose different resources.')}</p>}{give!==want&&(!myResources||myResources[give]<(tradeTab==='bank'?bankRate:qty))&&<p role="status">{tr('Не хватает ресурсов для обмена.','Not enough resources for this trade.')}</p>}{tradeTab==='bank'&&g.bank[want]<1&&<p role="status">{tr('Этот ресурс закончился в банке.','This resource is out of stock.')}</p>}{tradeTab==='bank'?<button className="primary" data-testid="island-bank-submit" disabled={give===want||!g.resources||g.resources[give]<(g.tradeRate??4)||g.bank[want]<1} onClick={()=>send({type:'ISLAND_BANK_TRADE',give,want})}>{tr('Обменять','Exchange')} {g.tradeRate}:1</button>:<><div className="island-controls-row"><label>{tr('Количество отдаю','Give amount')}<input type="number" min={1} max={9} value={qty} onChange={e=>setQty(Math.max(1,Math.min(9,+e.target.value||1)))}/></label><label>{tr('Количество прошу','Want amount')}<input type="number" min={1} max={9} value={receive} onChange={e=>setReceive(Math.max(1,Math.min(9,+e.target.value||1)))}/></label></div><label>{tr('Кому','To')}<select value={target} onChange={e=>setTarget(e.target.value)}><option value="all">{tr('Все игроки','Everyone')}</option>{state.players.filter(x=>x.id!==session.id).map(x=><option value={x.id} key={x.id}>{x.nickname}</option>)}</select></label><button className="primary" data-testid="island-offer-submit" disabled={Boolean(o)||give===want||!g.resources||g.resources[give]<qty} onClick={()=>send({type:'ISLAND_OFFER',target:target==='all'?null:target,give:{[give]:qty},want:{[want]:receive}})}>{tr('Предложить обмен','Make offer')}</button></>}</div>}
 {g.phase==='develop'&&!placing&&!trade&&<button className="secondary big island-end-turn" data-testid="island-end" onClick={()=>send({type:'ISLAND_END'})}>{tr('Завершить ход','End turn')}</button>}
     </section>}
     {!turn&&!finished&&!o&&<p className="parchment island-wait">{tr('Ходит','Acting')} <b>{name(g.currentPlayer)}</b></p>}
   </>}
 {finished&&results&&<div className="island-results-overlay">
   <section className="parchment island-results" aria-labelledby="island-winner">
     <Sail/>
     <span className="eyebrow">{g.winners.length>1?tr('Общая победа','Shared victory'):tr('Победитель','Winner')}</span>
     <h2 id="island-winner">{winner}</h2>
     <p>{tr('Очки за поселения, города и сеть дорог','Points for outposts, towns and road networks')}</p>
     {[...g.players].sort((a,b)=>b.total-a.total||b.resources-a.resources).map(p=>
       <div key={p.id} className={g.winners.includes(p.id)?'island-winner':''}>
         <span><strong>{name(p.id)}</strong>
           <small>{tr('Ресурсы','Resources')} · {p.resources}</small>
         </span>
         <span>{p.outposts} + {2*p.towns} + {p.bonus}</span>
         <b>{p.total}</b>
       </div>
     )}
     <p className="island-tiebreak">{tr(
       'При равных очках побеждает игрок с большим запасом ресурсов. Если запас тоже одинаковый, победа общая.',
       'Resources break a tie on points. If resource counts are also equal, players share the win.'
     )}</p>
     <button className="primary big" data-testid="island-review" onClick={()=>setResults(false)}>{tr('Рассмотреть остров','Review island')}</button>
     {host&&<button className="secondary big" onClick={reset}>{t.newGame}</button>}
   </section>
 </div>}
 </main>;
}

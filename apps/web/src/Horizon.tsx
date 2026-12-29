import {useArtwork} from './useArtwork';
import {useEffect,useState,useRef,type CSSProperties,type ReactNode} from 'react';
import {copy,type Copy} from './i18n';
import {PlayerToken,hex} from './screens';
import type {Player,RoomState,RoomAction,Session} from './network';
import {useCountdown} from './serverClock';
import type {PublicHorizon,Card,Kind,Material} from '../../../packages/games/seven-horizons/src/index';
import {Astrolabe,Seal,type Mark} from './horizon-symbols';
import {HorizonCity} from './HorizonCity';
import {BuildEffect, CityKnowledge, RecentMove} from './HorizonFeedback';
import {lastMove, neighbors, signed} from './horizonProgress';
import './horizon.css';
const palette:Record<Kind,{dark:string;light:string;ru:string;en:string}>={workshop:{dark:'#356451',light:'#dcead4',ru:'Мастерские',en:'Workshops'},commerce:{dark:'#a45620',light:'#ffdfb0',ru:'Торговля',en:'Commerce'},culture:{dark:'#924562',light:'#f7d9de',ru:'Культура',en:'Culture'},science:{dark:'#176880',light:'#c9eaec',ru:'Наука',en:'Science'},guard:{dark:'#9c342e',light:'#f7d4be',ru:'Охрана',en:'Guard'}};
const kinds=Object.keys(palette) as Kind[];
const paintings=import.meta.glob<string>('./art/horizon-paintings/*.webp',{eager:true,query:'?url',import:'default'});
const illustrations=import.meta.glob('./art/horizon-illustrations/*.svg',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
export function HorizonArt({kind,template=''}:{kind:Kind;template?:string}){
 const {src,onError}=useArtwork(paintings['./art/horizon-paintings/'+template+'.webp'], illustrations['./art/horizon-illustrations/'+template+'.svg']);
 if(src)return <img className="horizon-art horizon-illustration" src={src} alt="" aria-hidden="true" data-art={template} draggable={false} onError={onError}/>;
 const c=palette[kind];
 return <svg className="horizon-art" viewBox="0 0 160 100" role="presentation" aria-hidden="true"><rect width="160" height="100" fill={c.light}/><circle cx="126" cy="23" r="15" fill="#fff3cf" opacity=".85"/><path d="M0 61 31 36 57 54 90 28 130 61 160 38v62H0Z" fill={c.dark} opacity=".19"/><path d="M0 81Q47 69 91 83t69-3v20H0Z" fill={c.dark} opacity=".28"/>
 <g stroke="#493d36" strokeWidth="1.3" strokeLinejoin="round">
 {template==='grove'?<>{[45,78,111].map((x,i)=><g key={x}><path d={`M${x-4} 78h8V43h-8Z`} fill="#936848"/><path d={`M${x-24} 55q-5-22 13-23 10-27 22-7 18-3 16 22-4 13-51 8Z`} fill={i%2?'#81954e':'#466f51'}/></g>)}<path d="M23 79 63 69l32 12-40 11Z" fill="#b9905f"/></>:template==='kiln'||template==='forge'?<><path d="M31 78V44l24-23h55l20 23v34Z" fill={template==='forge'?'#b17550':'#9f9781'}/><path d="M31 44 55 21h55l20 23Z" fill="#cfab78"/><path d="M61 78V58q19-26 38 0v20Z" fill="#4f3d34"/><path d="M74 77q-9-15 5-26-1 12 7 14 11 4 3 12Z" fill="#e5974d"/><path d="M110 22V9h9v26" fill="#8b7760"/></>:kind==='commerce'?<><path d="M17 73h122v14H17Z" fill="#b18b62"/><path d="M36 73V37h31v36m26 0V37h30v36" fill="#d0a16e"/><path d="m29 37 17-19h18l11 19Zm56 0 19-19h17l12 19Z" fill="#a96346"/><path d="M73 81V57q7-10 14 0v24" fill="#674d37"/>{template==='harbor'&&<><path d="M6 87h148v13H6Z" fill="#6e9b9d"/><path d="m47 85 7 7h32l10-7Z" fill="#9e653b"/><path d="M74 84V55L54 79h20Z" fill="#fff2c9"/></>}</>:kind==='culture'?<><path d="M21 81h118v9H21Zm9-9h100v9H30Z" fill="#cbab93"/><path d="m27 38 53-25 53 25Z" fill="#a66c75"/><path d="M33 38h94v7H33Z" fill="#f3ddb8"/>{[43,65,95,117].map(x=><path key={x} d={`M${x-5} 45h10v28h-10Z`} fill="#f6e4ce"/>)}<path d="M73 73V52q7-8 14 0v21Z" fill="#65455b"/>{template==='festival'&&[18,142].map(x=><g key={x}><path d={`M${x} 80V49`} stroke="#52744a" strokeWidth="3"/><circle cx={x} cy="45" r="8" fill="#bb6e97"/></g>)}</>:kind==='science'?<>{template==='observatory'?<><path d="M35 84V49h90v35Z" fill="#a7b9a9"/><path d="M29 49q8-41 51-41t51 41Z" fill="#5494a2"/><path d="m71 48 35-35 8 8-35 34Z" fill="#f0d29e"/><path d="M68 84V62h24v22Z" fill="#3f6470"/></>:template==='herbs'?<><path d="M31 82V29h98v53Z" fill="#d0c7a4"/><path d="m25 29 55-21 55 21Z" fill="#6a9b81"/>{[49,80,111].map(x=><g key={x}><path d={`M${x-10} 79h20l-3-14H${x-7}Z`} fill="#a56a4c"/><path d={`M${x} 65V42q-25-18 0 10 25-26 0 13Z`} fill="#537b4c"/></g>)}</>:<><path d="M32 82V35l24-18h58l14 18v47Z" fill="#9eb0a5"/>{[[65,51,18],[101,68,13]].map(([x,y,r])=><g key={x}><circle cx={x} cy={y} r={r} fill="#b78955"/>{Array.from({length:8},(_,i)=><rect key={i} x={x-3} y={y-r-4} width="6" height="7" fill="#b78955" transform={`rotate(${i*45} ${x} ${y})`}/>)}<circle cx={x} cy={y} r="5" fill="#385b63"/></g>)}</>}</>:<><path d="M23 83V43h25v40m64 0V43h25v40M45 83V58h70v25Z" fill="#a38d76"/><path d="M21 43v-8h6v-7h8v7h7v-7h7v15m62 0V28h7v7h8v-7h7v7h6v8" fill="#cdb294"/><path d="M70 83V66q10-13 20 0v17Z" fill="#5a4841"/><path d="M81 56V17l26 7-26 10" fill="#bd6751"/>{template==='sentinel'&&<path d="M54 58V35h52v23Z" fill="#c4b7a4"/>}</>}
 </g><path d="M0 94h160" stroke={c.dark} strokeWidth="3" opacity=".6"/></svg>
}
export function HorizonPreview(){return <div className="horizon-preview" aria-hidden="true"><div className="horizon-preview-fan">{(['commerce','science','culture'] as Kind[]).map((kind,i)=><div key={kind} style={{'--tilt':(i-1)*14+'deg','--accent':palette[kind].dark} as CSSProperties}><span>{['II','III','I'][i]}</span><HorizonArt kind={kind} template={['harbor','observatory','festival'][i]}/><b>{['◉','✧','✿'][i]}</b></div>)}</div><span>SEVEN HORIZONS</span></div>}

type Seat = PublicHorizon['players'][number];
type Table = RoomState<PublicHorizon>;
type HandCard = NonNullable<PublicHorizon['private']>['hand'][number];
type Language = 'ru' | 'en';
type Decision = 'build' | 'salvage';
const tokens = {
  ru:{
    coin:'Монеты', point:'Очки', guard:'Охрана', production:'Ресурсы', wood:'Дерево', stone:'Камень', metal:'Металл',
    stars:'Астрономия', healing:'Медицина', craft:'Механика',
    printed:'Карты', knowledge:'Наука', treasury:'Казна', expedition:'Экспедиции', diversity:'Развитие'
  },
  en:{
    coin:'Coins', point:'Score', guard:'Guard', production:'Materials', wood:'Wood', stone:'Stone', metal:'Metal',
    stars:'Astronomy', healing:'Medicine', craft:'Mechanics',
    printed:'Cards', knowledge:'Science', treasury:'Treasury', expedition:'Expeditions', diversity:'Diversity'
  }
};
const breakdown = [
  ['printed','deck'],['knowledge','science'],['treasury','coin'],['expedition','guard'],['diversity','diversity']
] as const;
const resources:Material[]=['wood','stone','metal'];
const numerals = ['I','II','III'];
const translate=(lang:Language)=>(r:string,e:string)=>lang==='ru'?r:e;
const cardName=(card:Card,lang:Language)=>lang==='ru'?card.name:card.en;
const kindStyle=(kind:Kind)=>({'--hue':palette[kind].dark,'--wash':palette[kind].light} as CSSProperties);
const playerStyle=(player?:Player)=>({'--seat':player?hex(player.color):'#54788b'} as CSSProperties);
const playerName=(player?:Player)=>player?.nickname||'—';

function Value({icon,n,lang,plus=false}:{icon:keyof typeof tokens.ru & Mark;n:number;lang:Language;plus?:boolean}){
  const caption=tokens[lang][icon];
  return <span className={'horizon-value value-'+icon} title={caption}>
    <Seal icon={icon}/><span className="horizon-sr">{caption} </span>{plus&&n>0?'+':''}{n}
  </span>;
}

function Effects({card,lang}:{card:Card;lang:Language}){
  return <span className="horizon-effects">
    {card.yield&&<Value plus lang={lang} icon={card.yield} n={1}/>}
    {card.coins>0&&<Value plus lang={lang} icon="coin" n={card.coins}/>}
    {card.points>0&&<Value plus lang={lang} icon="point" n={card.points}/>}
    {card.guard>0&&<Value plus lang={lang} icon="guard" n={card.guard}/>}
    {card.science&&<Value plus lang={lang} icon={card.science} n={1}/>}
  </span>;
}

function Clock({deadline}:{deadline:number}){
  const left=useCountdown(deadline);
  return <span role="timer" className={'horizon-timer'+(left<=10?' urgent':'')}><Seal icon="timer"/>{Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</span>;
}

function RoundPath({g,lang}:{g:PublicHorizon;lang:Language}){
  const tr=translate(lang);
  const lastRound=g.round===g.rounds;
  return <div className="horizon-round" data-testid="horizon-round">
    <strong>{tr('Эпоха','Era')} {numerals[g.era-1]}</strong>
    <div className="horizon-dots" aria-hidden="true">
      {Array.from({length:g.rounds},(_,i)=><i key={i} className={i+1===g.round?'current':i+1<g.round?'past':''}/>)}
    </div>
    <span>{tr('Раунд','Round')} {g.round}/{g.rounds}</span>
    {g.phase!=='finished'&&<span className={'horizon-pass '+g.direction}>
      {!lastRound&&<Seal icon="arrow"/>}{lastRound?tr('Конец эпохи','Era ends'):g.direction==='left'?tr('Передача влево','Pass left'):tr('Передача вправо','Pass right')}
    </span>}
  </div>;
}

function Status({state,host,t,lang,send,onLeave,onReset,onResults}:{
  state:Table;host:boolean;t:Copy;lang:Language;send:(a:RoomAction)=>boolean;
  onLeave:()=>void;onReset:()=>void;onResults:()=>void;
}){
  const g=state.game!,tr=translate(lang),finished=g.phase==='finished',locked=!!g.private?.choice;
  const phase=finished?t.finished:state.paused?t.paused:locked?tr('Выбор принят','Choice locked'):tr('Выбор карт','Choose your cards');
  const ready=g.players.filter(p=>p.ready).length;
  return <header className="horizon-heading">
    <div className="horizon-title">
      <Astrolabe/>
      <div>
        <span className="horizon-caption">Seven Horizons · {state.code}</span>
        <h1 data-testid="game-status">{phase}</h1>
      </div>
    </div>
    <RoundPath key={g.era} g={g} lang={lang}/>
    <div className="horizon-actions">
      {!finished&&<div className="horizon-ready" aria-live="polite">
        <Seal icon="check"/><b data-testid="horizon-ready-count">{ready}/{g.players.length}</b>
        <span>{tr('выбрали','ready')}</span>
      </div>}
      {!finished&&state.deadline!==null&&!state.paused&&<Clock deadline={state.deadline}/>}
      {finished&&<button className="horizon-button" onClick={onResults}>{t.results}</button>}
      {host&&<>
        {!finished&&<button className="horizon-button" onClick={()=>send({type:state.paused?'RESUME':'PAUSE'})}>
          <Seal icon={state.paused?'play':'pause'}/>{state.paused?t.resume:t.pause}
        </button>}
        <button className="horizon-button ghost" onClick={onReset}>{t.reset}</button>
      </>}
      <button className="horizon-close" title={t.leave} aria-label={t.leave} onClick={onLeave}><Seal icon="close"/></button>
    </div>
  </header>;
}

// Only public cards belong here. The board and ledger never read another seat's hand.
function City({seat,player,lang,era,finished,open}:{
  seat:Seat;player?:Player;lang:Language;era:number;finished:boolean;open:()=>void;
}){
  const tr=translate(lang);
  return <section className={'horizon-city'+(seat.ready?' locked':'')} style={playerStyle(player)}>
    <header>
      {player&&<PlayerToken p={player}/>}
      <div className="horizon-citizen">
        <h2 title={playerName(player)}>{playerName(player)}</h2>
        <div><Value icon="coin" n={seat.coins} lang={lang}/><Value icon="guard" n={seat.strength} lang={lang}/></div>
      </div>
      {!finished&&<span className="horizon-vote">
        <Seal icon={seat.ready?'check':'deck'}/>{seat.ready?tr('Готово','Ready'):tr('Выбирает','Choosing')}
      </span>}
      <strong className="horizon-prestige" key={seat.score.total}><Value icon="point" n={seat.score.total} lang={lang}/></strong>
    </header>
    <button className="horizon-lanes" aria-label={tr('Постройки и очки','Buildings and score')+' · '+playerName(player)} onClick={open}>
      <HorizonCity built={seat.built} era={era}/>
      {kinds.map(k=>{
        const count=seat.built.filter(c=>c.kind===k).length;
        return <span key={k} className={'horizon-lane'+(count?' built':'')} style={kindStyle(k)}>
          <span className="horizon-lane-caption">{palette[k][lang]}</span>
          <span className="horizon-lane-count"><Seal icon={k}/>{count}</span>
        </span>;
      })}
    </button>
  </section>;
}

function Reveal({g,players,lang}:{g:PublicHorizon;players:Player[];lang:Language}){
  const tr=translate(lang),last=g.events.at(-1);
  return <section className="horizon-reveal" aria-live="polite">
    <header>
      <h2>{last?tr('Итоги раунда','Round results'):tr('Выбирайте тайно','Choose in secret')}</h2>
      <span>{last?tr('Эпоха ','Era ')+numerals[last.era-1]+' · '+tr('Раунд ','Round ')+last.round:tr('Когда все выберут, ходы сработают вместе','All moves take effect together')}</span>
    </header>
    <div className="horizon-events">
      {g.players.map(seat=>{
        const player=players.find(p=>p.id===seat.id);
        const change=lastMove(g,seat);
        const event=change?.event;
        if(!event||!change)return <article key={seat.id} className={'horizon-facedown'+(seat.ready?' is-locked':'')} style={playerStyle(player)}>
          <div className="horizon-back"><Astrolabe/></div>
          <div><b>{playerName(player)}</b><span>{seat.ready?tr('Карта выбрана','Card locked'):tr('Выбор на телефоне','Choose on phone')}</span></div>
          {seat.ready&&<Seal icon="lock"/>}
        </article>;
        return <article className="horizon-flip" key={event.card.id} style={{...playerStyle(player),...kindStyle(event.card.kind)}}>
          <div className="horizon-event-art"><HorizonArt kind={event.card.kind} template={event.card.template}/></div>
          <div className="horizon-event-body">
            <b>{playerName(player)}</b>
            <strong>{cardName(event.card,lang)}</strong>
            <span className="horizon-outcome">
              <span>{event.mode==='build'?tr('Построено','Built'):tr('Продано','Sold')}</span>
              <Value icon="coin" n={change.coins} lang={lang} plus/>
              <Value icon="point" n={change.points} lang={lang} plus/>
            </span>
            {event.round===g.rounds&&<small>{tr('Из них за охрану ','Guard included ')}{signed(change.guard)}</small>}
          </div>
        </article>;
      })}
    </div>
  </section>;
}

function Economy({seat,lang}:{seat:Seat;lang:Language}){
  const labels=tokens[lang];
  return <section className="horizon-phone-stats">
    <div><small>{labels.coin}</small><b data-testid="horizon-coins"><Value n={seat.coins} icon="coin" lang={lang}/></b></div>
    <div><small>{labels.point}</small><b><Value n={seat.score.total} icon="point" lang={lang}/></b></div>
    <div><small>{labels.guard}</small><b><Value n={seat.strength} icon="guard" lang={lang}/></b></div>
    <div><small>{labels.production}</small><b>{resources.map(k=><Value key={k} icon={k} n={seat.production[k]} lang={lang}/>)}</b></div>
  </section>;
}

function ProductionCost({card,seat,lang}:{card:HandCard;seat:Seat;lang:Language}){
  const tr=translate(lang);
  const needs=resources.filter(k=>card.needs[k]);
  return <div className="horizon-cost">
    <span>{tr('Основа','Base')} <Value icon="coin" n={card.cost} lang={lang}/></span>
    {needs.map(k=>{
      const extra=Math.max(0,(card.needs[k]??0)-seat.production[k]);
      return <span key={k} title={tokens[lang][k]}>
        <Seal icon={k}/>{tokens[lang][k]} {extra>0?<Value icon="coin" n={extra} lang={lang} plus/>:<Seal icon="check"/>}
      </span>;
    })}
  </div>;
}

function Hand({seat,g,players,available,lang,send}:{
  seat:Seat;g:PublicHorizon;players:Player[];available:boolean;lang:Language;send:(a:RoomAction)=>boolean;
}){
  const [selected,setSelected]=useState<string|null>(null);
  const tr=translate(lang),hand=g.private?.hand??[],choice=g.private?.choice;
  const adjacent=neighbors(g.players,seat);
  const recipient=adjacent[g.direction==='left'?0:adjacent.length-1];
  const next=playerName(players.find(p=>p.id===recipient.id));
  const pass=g.round===g.rounds?tr('Последняя карта уйдёт в сброс. Сравним охрану.','Discard the last card, then compare guards.'):
    tr('Остальные карты получит ','The other cards go to ')+next+'.';
  const chosen=hand.find(c=>c.id===(choice?.cardId??selected));
  const submit=(mode:Decision)=>{
    if(!chosen||choice||!available||mode==='build'&&!chosen.canBuild)return;
    send({type:'HORIZON_CHOOSE',cardId:chosen.id,mode,draftId:g.draftId,era:g.era,round:g.round});
  };
  if(choice&&chosen)return <section className="horizon-locked">
    <div className="horizon-pick" style={kindStyle(chosen.kind)}>
      <HorizonArt kind={chosen.kind} template={chosen.template}/>
      <div>
        <small><Seal icon="lock"/>{choice.mode==='build'?tr('Строительство','Build'):tr('Продажа','Sell')}</small>
        <strong>{cardName(chosen,lang)}</strong>
        {choice.mode==='build'?<Effects card={chosen} lang={lang}/>:<Value icon="coin" n={3} lang={lang} plus/>}
      </div>
    </div>
    <p>{tr('Когда все выберут, ходы сработают одновременно.','All moves take effect once everyone picks.')} {pass}</p>
    <div className="horizon-waiting">
      {g.players.map(p=>{
        const player=players.find(x=>x.id===p.id);
        return <span className={p.ready?'chosen':''} key={p.id}><Seal icon={p.ready?'check':'deck'}/>{playerName(player)}</span>;
      })}
    </div>
  </section>;
  return <section className="horizon-hand">
    <h2>{tr('Выберите одну карту','Choose one card')} <small>{hand.length}</small></h2>
    <p>{tr('Постройте или продайте за 3 монеты.','Build or sell for 3 coins.')} {pass}</p>
    <div className="horizon-card-grid">
      {hand.map(c=><button type="button" className={'horizon-card'+(chosen===c?' selected':'')+(c.canBuild?'':' costly')}
        key={c.id} style={kindStyle(c.kind)}
        data-testid={'horizon-card-'+c.id} disabled={!available}
        aria-pressed={chosen===c} onClick={()=>setSelected(chosen===c?null:c.id)}>
        <span className="horizon-card-category"><Seal icon={c.kind}/>{c.science?tokens[lang][c.science]:c.yield?tokens[lang][c.yield]:palette[c.kind][lang]}</span>
        <span className="horizon-card-art">
          <HorizonArt kind={c.kind} template={c.template}/>
          <span className="horizon-price">
            <span className="horizon-sr">{tr('Цена','Price')} </span>
            <Value icon="coin" n={c.buildCost} lang={lang}/>
          </span>
          {chosen===c&&<span className="horizon-chosen"><Seal icon="check"/></span>}
        </span>
        <strong>{cardName(c,lang)}</strong>
        <Effects card={c} lang={lang}/>
        {!c.canBuild&&<small>{tr('Только продажа','Sell only')}</small>}
      </button>)}
    </div>
    {chosen&&<div className="horizon-confirm has-choice">
      <div className="horizon-choice-label">
        <strong>{cardName(chosen,lang)}</strong>
        <button className="horizon-close" aria-label={tr('Снять выбор','Deselect')} onClick={()=>setSelected(null)}><Seal icon="close"/></button>
      </div>
      <ProductionCost card={chosen} seat={seat} lang={lang}/>
      <BuildEffect card={chosen} seat={seat} lang={lang} g={g}/>
      <div className="horizon-confirm-actions">
        <button className="horizon-button action" data-testid="horizon-build" disabled={!available||!chosen.canBuild} onClick={()=>submit('build')}>
          {tr('Построить','Build')} <Value icon="coin" n={chosen.buildCost} lang={lang}/>
        </button>
        <button className="horizon-button" data-testid="horizon-salvage" disabled={!available} onClick={()=>submit('salvage')}>
          {tr('Продать','Sell')} <Value icon="coin" n={3} lang={lang} plus/>
        </button>
      </div>
      <small className="horizon-sell-note">{tr('Продажа даёт 3 монеты (+1 очко казны) вместо эффекта карты.','Selling gives 3 coins (+1 treasury point) instead of the card effect.')}</small>
    </div>}
  </section>;
}

function Modal({title,close,children,className}:{title:string;close:()=>void;children:ReactNode;className:string}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const node=ref.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={ref} className={'horizon-modal '+className} aria-label={title} onCancel={close}>
    <button className="horizon-close" aria-label={title} onClick={close}><Seal icon="close"/></button>
    {children}
  </dialog>;
}

function Breakdown({seat,lang}:{seat:Seat;lang:Language}){
  return <div className="horizon-breakdown">
    {breakdown.map(([metric,icon])=><div key={metric}>
      <span>{tokens[lang][metric]}</span><b><Seal icon={icon}/>{seat.score[metric]}</b>
    </div>)}
  </div>;
}

function Ledger({seat,player,lang,g,onClose}:{g:PublicHorizon;seat:Seat;player?:Player;lang:Language;onClose:()=>void}){
  const tr=translate(lang);
  return <Modal title={tr('Постройки и очки','Buildings and score')} className="horizon-ledger" close={onClose}>
    <h2>{playerName(player)} <Value icon="point" n={seat.score.total} lang={lang}/></h2>
    <HorizonCity built={seat.built} era={g.era}/>
    <Breakdown seat={seat} lang={lang}/>
    <CityKnowledge g={g} seat={seat} lang={lang}/>
    <h3>{tr('Постройки','Buildings')} · {seat.built.length}</h3>
    {seat.built.length?<div className="horizon-ledger-cards">
      {seat.built.map(c=><div key={c.id} style={kindStyle(c.kind)}>
        <HorizonArt kind={c.kind} template={c.template}/>
        <div>
          <small>{numerals[c.era-1]} · {palette[c.kind][lang]}</small>
          <strong>{cardName(c,lang)}</strong><Effects card={c} lang={lang}/>
        </div>
      </div>)}
    </div>:<p>{tr('Здесь появятся построенные карты.','Built cards will appear here.')}</p>}
  </Modal>;
}

function Results({state,host,t,lang,onReview,onReset}:{
  state:Table;host:boolean;t:Copy;lang:Language;onReview:()=>void;onReset:()=>void;
}){
  const g=state.game!,tr=translate(lang);
  const ranked=[...g.players].sort((a,b)=>b.score.total-a.score.total||b.coins-a.coins);
  const winner=g.winners.map(id=>playerName(state.players.find(p=>p.id===id))).join(' · ');
  return <Modal title={t.results} className="horizon-results" close={onReview}>
    <header>
      <Seal icon="crown"/>
      <span className="horizon-caption">{g.winners.length>1?tr('Общая победа','Shared victory'):tr('Победа','Victory')}</span>
      <h2>{winner}</h2>
    </header>
    <div className="horizon-standings">
      {ranked.map(seat=>{
        const player=state.players.find(p=>p.id===seat.id);
        const rank=ranked.findIndex(p=>p.score.total===seat.score.total&&p.coins===seat.coins)+1;
        return <div key={seat.id} className={'horizon-result'+(g.winners.includes(seat.id)?' winner':'')} style={playerStyle(player)}>
          <div className="horizon-winner-name">
            <b>{rank}</b>
            {player&&<PlayerToken p={player}/>}
            <strong>{playerName(player)}</strong>
            <Value n={seat.coins} icon="coin" lang={lang}/>
            <span className="horizon-prestige"><Value n={seat.score.total} icon="point" lang={lang}/></span>
          </div>
          <Breakdown seat={seat} lang={lang}/>
        </div>;
      })}
    </div>
    <div className="horizon-result-actions">
      <button className="horizon-button action" data-testid="horizon-review" onClick={onReview}>{tr('Посмотреть цивилизации','Review civilizations')}</button>
      {host&&<button className="horizon-button" onClick={onReset}>{t.newGame}</button>}
    </div>
  </Modal>;
}

export function HorizonMatch({t,state,session,available,send,exit}:{
  t:Copy;state:Table;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void;
}){
  const g=state.game!,lang=t===copy.ru?'ru':'en',host=session.role==='host';
  const finished=g.phase==='finished',tr=translate(lang);
  const me=g.players.find(p=>p.id===session.id);
  const [inspected,setInspected]=useState<string|null>(null);
  const [review,setReview]=useState(false);
  const seat=g.players.find(p=>p.id===inspected);
  const player=(id:string)=>state.players.find(p=>p.id===id);
  const reset=()=>{if(confirm(t.resetConfirm))send({type:'RESET'})};
  useEffect(()=>{setInspected(null);setReview(false)},[g.draftId,finished]);
  return <main className={'horizon-match '+(host?'horizon-host':'horizon-phone')} data-era={g.era} data-seats={g.players.length}>
    <Status state={state} host={host} t={t} lang={lang} send={send} onLeave={exit} onReset={reset} onResults={()=>setReview(false)}/>
    {host||finished?<div className="horizon-table">
      <div className="horizon-cities">
        {g.players.map(p=><City key={p.id} seat={p} player={player(p.id)} lang={lang} era={g.era} finished={finished} open={()=>setInspected(p.id)}/>)}
      </div>
      <Reveal g={g} players={state.players} lang={lang}/>
    </div>:me&&<>
      <Economy seat={me} lang={lang}/>
      <RecentMove key={g.era+'-'+g.round} seat={me} g={g} lang={lang}/>
      <Hand key={g.draftId+'-'+g.era+'-'+g.round} seat={me} g={g} players={state.players} available={available} lang={lang} send={send}/>
      <button className="horizon-own" onClick={()=>setInspected(me.id)}>
        <HorizonCity built={me.built} era={g.era}/>
        <span><Seal icon="city"/>{tr('Мой город и очки','My city and score')} · {me.built.length}<Seal icon="arrow"/></span>
      </button>
    </>}
    {seat&&(!finished||review)&&<Ledger g={g} seat={seat} player={player(seat.id)} lang={lang} onClose={()=>setInspected(null)}/>}
    {finished&&!review&&<Results state={state} t={t} host={host} lang={lang} onReview={()=>setReview(true)} onReset={reset}/>}
  </main>;
}

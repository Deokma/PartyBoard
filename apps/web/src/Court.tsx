import {useArtwork} from './useArtwork';
import {useEffect,useState,type CSSProperties} from 'react';
import {copy,type Copy} from './i18n';
import {PlayerToken,hex} from './screens';
import type {RoomState,Session,RoomAction} from './network';
import {ROLES,type PublicCourt,type RoleId,type District} from '../../../packages/games/crown-conspiracy/src/index';
import './court.css';

import {CourtGlyph,CourtSeal,DistrictArt,palette} from './court-art';

const roleColors=['#846c8d','#b98e48','#668b89','#c09a50','#a56848','#567d69','#9e5559'];
const paintings=import.meta.glob<string>('./art/court-paintings/*.webp',{eager:true,query:'?url',import:'default'});
const portraits=import.meta.glob('./art/court-portraits/*.svg',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
export function RoleArt({role}:{role:RoleId}){
 const {src,onError}=useArtwork(paintings['./art/court-paintings/'+role+'.webp'], portraits['./art/court-portraits/'+role+'.svg']);
 if(src)return <img className="court-role-art court-portrait" data-art={role} src={src} alt="" aria-hidden="true" draggable={false} onError={onError}/>;
 const i=ROLES.findIndex(r=>r.id===role),c=roleColors[i]??'#8e7362';
 return <svg className="court-role-art" aria-hidden="true" viewBox="0 0 120 80">
 <rect width="120" height="80" fill="#e4cfa5"/><circle cx="60" cy="40" r="28" fill={c} opacity=".18"/>
 <g stroke="#47382e" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
 {role==='whisperer'?<><path d="M30 68q4-48 30-56 26 8 30 56Z" fill={c}/><path d="M38 44q7-26 22-28 15 2 22 28l-22 18Z" fill="#514450"/><path d="M44 39q7-5 12 2m8 0q5-7 12-2" stroke="#ecd39b" fill="none" strokeWidth="3"/></>:role==='regent'?<><path d="M26 46 17 24l27 12 16-27 16 27 27-12-9 22-5 16H31Z" fill="#d9aa54"/><path d="M33 51h54v11H33Z" fill={c}/><circle cx="60" cy="45" r="6" fill="#915e4d"/></>:role==='scribe'?<><path d="M21 62V29q21-5 39 8 18-13 39-8v33q-22-4-39 8-17-12-39-8Z" fill="#f4e5be"/><path d="M60 37v32m-30-28 18 4m-18 7 18 4m29-11 14-4m-14 15 14-5" stroke="#987c52" strokeWidth="1.5"/><path d="M64 9 95 17 68 53l-9 6 7-18Z" fill={c}/></>:role==='broker'?<><path d="M25 34q6-19 35-19t35 19l-12 33H37Z" fill="#9f8256"/><path d="M40 24h40l-11-9H51Z" fill="#d7bc77"/>{[[43,58],[60,49],[77,58]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="13" fill="#e0b65d"/><circle cx={x} cy={y} r="9" fill="none" stroke="#a37b40"/><path d={`M${x} ${y-5}v10m-4-5h8`} stroke="#a37b40"/></g>)}</>:role==='mason'?<><path d="M21 67h78v-12H67V37h27l-34-24-34 24h27v18H21Z" fill={c}/><path d="M33 38h54M30 55h59M42 55v12m34-12v12m-16-30v18" stroke="#e4cbaa" fill="none"/></>:role==='wright'?<><path d="m32 66 40-36 5 6-38 38Z" fill="#a57847"/><path d="m57 32 18-20 25 20-17 20Z" fill={c}/><path d="m67 24 15 13m-40 16 6 6m-14 2 8 6" stroke="#d9c18e" fill="none"/></>:<><path d="M28 18 60 9l32 9v25q-4 24-32 32-28-8-32-32Z" fill={c}/><path d="M40 24 60 18l20 6v17q-2 17-20 24-18-7-20-24Z" fill="#d5bd91"/><path d="m60 27 7 12 14 2-10 10 3 12-14-6-14 6 3-12-10-10 14-2Z" fill={c}/></>}
 </g>
 </svg>
}
export function CourtPreview(){return <div className="court-preview" aria-hidden="true"><div className="court-preview-strip"><DistrictArt kind="market"/><DistrictArt kind="civic" template="palace"/><DistrictArt kind="guard"/></div><div className="court-preview-role"><RoleArt role="regent"/></div><span>CROWN &amp; CONSPIRACY</span></div>}
const roleOf=(id?:RoleId|null)=>ROLES.find(r=>r.id===id);
const title=(id:RoleId|null|undefined,ru:boolean)=>roleOf(id)?.[ru?'name':'en']??'—';
const effect=(id:RoleId,ru:boolean)=>roleOf(id)?.[ru?'effect':'effectEn'];
type MatchProps={t:Copy;state:RoomState<PublicCourt>;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void};
type SharedProps={g:PublicCourt;ru:boolean;name:(id?:string)=>string};
type CourtPlayer=PublicCourt['players'][number];

function Countdown({deadline,paused}:{deadline:number|null;paused:boolean}){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!deadline||paused)return;
    setNow(Date.now());
    const id=setInterval(()=>setNow(Date.now()),500);
    return ()=>clearInterval(id);
  },[deadline,paused]);
  if(!deadline)return null;
  const left=Math.max(0,Math.ceil((deadline-now)/1000));
  return <span className={'court-clock'+(left<10?' urgent':'')}><CourtGlyph name="clock"/>{paused?'Ⅱ':Math.floor(left/60)+':'+String(left%60).padStart(2,'0')}</span>;
}

function RecordBook({g,ru,name}:SharedProps){
  const eventText=(e:PublicCourt['events'][number])=>{
    const actor=name(e.player);
    switch(e.key){
      case 'round':return (ru?'Раунд ':'Round ')+e.round;
      case 'drafted':return actor+(ru?' · тайная роль выбрана':' chose a secret role');
      case 'revealed':return actor+' · '+title(e.role,ru);
      case 'marked':return actor+(ru?' · цель — ':' targeted ')+title(e.role,ru);
      case 'levy':return actor+' +'+e.amount+(ru?' от ':' from ')+name(e.other);
      case 'coins':return actor+' +'+e.amount+(ru?' в казну':' gold');
      case 'blueprints':return actor+' · '+(ru?'чертежи':'blueprints')+' +'+e.amount;
      case 'built':return actor+' · '+(ru?e.district?.name:e.district?.en);
      case 'end':return ru?'Партия завершена':'Match finished';
    }
  };
  return <section className="court-log">
    <h2><CourtGlyph name="feather"/>{ru?'Хроника двора':'Court chronicle'}</h2>
    <div tabIndex={0} role="log">
      {g.events.map((e,i)=><p key={[e.round,e.key,e.player,e.district?.id,i].join('/')} className={'court-entry e-'+e.key}>
        <CourtGlyph name={e.key==='drafted'?'locked':e.key==='built'?'build':e.key==='revealed'||e.key==='marked'?'eye':e.key==='blueprints'?'blueprints':e.key==='coins'||e.key==='levy'?'coins':'crown'}/>
        <span>{eventText(e)}</span>
      </p>).reverse()}
    </div>
  </section>;
}

function City({player,profile,g,ru,name}:{player:CourtPlayer;profile?:RoomState['players'][number]} & SharedProps){
  const current=g.currentPlayer===player.id&&g.phase!=='finished';
  const role=player.role?title(player.role,ru):player.chosen?(ru?'Тайная роль':'Secret role'):
    current?(ru?'Выбирает роль':'Choosing role'):(ru?'Ждёт выбора':'Waiting to choose');
  const label=ru?'Кварталы':'Districts',coins=ru?'Монеты':'Coins',plans=ru?'Чертежи':'Blueprints',points=ru?'Очки':'Points';
  const slots=Math.max(g.goal,player.built.length);
  return <section className={'court-city'+(current?' active':'')} style={{'--player':profile?hex(profile.color):'#698878','--slots':slots} as CSSProperties}>
    <header>
      {profile&&<PlayerToken p={profile}/>}
      <h2 title={name(player.id)}>{name(player.id)}</h2>
      <span className="court-city-role">{!player.role&&<CourtGlyph name={player.chosen?'locked':'draft'}/>}{role}</span>
      <div className="court-counters">
        <span title={label} aria-label={label+' '+player.built.length+'/'+g.goal}><CourtGlyph name="build"/>{player.built.length}/{g.goal}</span>
        <span title={plans} aria-label={plans+' '+player.handCount}><CourtGlyph name="blueprints"/>{player.handCount}</span>
        <span title={coins} key={'coins'+player.coins} aria-label={coins+' '+player.coins}><CourtGlyph name="coins"/>{player.coins}</span>
        <b title={points} key={'score'+player.score.total} aria-label={points+' '+player.score.total}><CourtGlyph name="star"/>{player.score.total}</b>
      </div>
    </header>
    <div className="court-city-track">
      {player.built.map(c=><div key={c.id} className="district-mini" title={(ru?c.name:c.en)+' · '+c.points}>
        <DistrictArt kind={c.kind} template={c.template}/>
        <span className="district-ribbon" style={{'--category':palette[c.kind].color} as CSSProperties}>
          <span>{ru?c.name:c.en}</span><b><CourtGlyph name="star"/>{c.points}</b>
        </span>
      </div>)}
      {Array.from({length:slots-player.built.length},(_,i)=><div className="district-empty" key={i} aria-hidden="true">
        <svg viewBox="0 0 120 38"><path d="M5 19 55 6h10l50 13v5L65 37H55L5 24Z" fill="#432c4f99"/>
          <path d="M5 17 55 4h10l50 13-50 13H55Z" fill="#ffda982e" stroke="#ffe0a6" strokeWidth="1.5" strokeDasharray="4 3"/>
        </svg>
        <span>{i+player.built.length+1}</span>
      </div>)}
    </div>
  </section>;
}

function Tableau({g,ru,name,players,winner}:SharedProps & {players:RoomState['players'];winner:string}){
  const finished=g.phase==='finished',current=g.players.find(p=>p.id===g.currentPlayer);
  // Only public, already-revealed roles are represented on the shared display.
  const role=finished?'regent':current?.role;
  return <div className="court-board">
    <div className="court-cities" data-players={g.players.length}>
      {g.players.map(p=><City key={p.id} player={p} profile={players.find(x=>x.id===p.id)} g={g} ru={ru} name={name}/>)}
    </div>
    <aside className="court-side">
      <section className="court-active" aria-live="polite">
        <div className="court-active-art" key={g.round+g.currentPlayer+role}>
          {role?<RoleArt role={role}/>:<div className="court-backed"><i/><i/><i><CourtSeal/></i></div>}
        </div>
        <div>
          <span className="eyebrow">{finished?(ru?'Победа':'Victory'):role?(ru?'Открытая роль':'Revealed role'):(ru?'Роли скрыты':'Roles are hidden')}</span>
          <h2>{finished?winner:role?title(role,ru):name(g.currentPlayer)}</h2>
          <p>{finished?(ru?'Партия завершена':'Match finished'):role?effect(role,ru):
            (ru?'Выбор на телефоне. Роли откроются в порядке хода.':'Choose on your phone. Roles are revealed in turn order.')}</p>
          {!finished&&!role&&<div className="court-tally">
            {g.players.map(p=><i key={p.id} className={p.chosen?'ready':''}/>)}{g.players.filter(p=>p.chosen).length}/{g.players.length}
          </div>}
        </div>
      </section>
      <RecordBook g={g} ru={ru} name={name}/>
    </aside>
  </div>;
}

type TurnProps={g:PublicCourt;ru:boolean;ready:boolean;send:MatchProps['send']};
function ChooseRole({g,ru,ready,send}:TurnProps){
  const [choice,choose]=useState<RoleId|null>(null);
  const target=g.phase==='mark';
  const options=target?g.markTargets:g.availableRoles;
  const hint=target?(ru?'Назовите роль, чтобы забрать до двух монет при её раскрытии.':'Name a role to take up to two coins when it appears.'):
    (ru?'Коснитесь карты, чтобы узнать способность. Чем меньше номер, тем раньше ход.':'Tap a card to see its ability. Lower ranks act first.');
  return <>
    <div className={target?'court-mark-grid':'court-role-grid'}>
      {options.map(id=>{
        const role=roleOf(id)!;
        return <button className={(target?'court-mark-card':'court-role-card')+(choice===id?' selected':'')} key={id}
          disabled={!ready} data-testid={(target?'court-target-':'court-role-')+id}
          onClick={()=>choose(id)} aria-pressed={choice===id} aria-label={role.rank+' · '+title(id,ru)}>
          <div className="court-portrait-window"><RoleArt role={id}/><i>{role.rank}</i>{choice===id&&<CourtGlyph name="check"/>}</div>
          <b>{title(id,ru)}</b>
        </button>;
      })}
    </div>
    <div className="court-ability" aria-live="polite">
      <CourtGlyph name={target?'eye':'draft'}/>
      <p>{choice?<><b>{title(choice,ru)}. </b>{target?hint:effect(choice,ru)}</>:hint}</p>
    </div>
    {target?<div className="court-mark-actions">
      <button className="primary big" data-testid="court-mark" disabled={!ready||!choice} onClick={()=>choice&&send({type:'COURT_MARK',role:choice})}>{ru?'Выбрать цель':'Mark target'}</button>
      <button className="secondary big" data-testid="court-skip-mark" disabled={!ready} onClick={()=>send({type:'COURT_MARK',role:null})}>{ru?'Пропустить':'Skip'}</button>
    </div>:<button className="primary big" data-testid="court-confirm-role" disabled={!ready||!choice} onClick={()=>choice&&send({type:'COURT_DRAFT',role:choice})}>
      <CourtGlyph name="locked"/>{ru?'Подтвердить тайный выбор':'Confirm secret choice'}
    </button>}
  </>;
}

function Blueprint({card,me,turn,g,ru,ready,send}:TurnProps & {card:District;me?:CourtPlayer;turn:boolean}){
  const p=palette[card.kind],legal=g.legalBuilds.find(l=>l.id===card.id);
  const duplicate=me?.built.some(c=>c.template===card.template);
  const cost=legal?.cost??card.cost;
  const building=turn&&g.phase==='build';
  const message=duplicate?(ru?'Уже построен':'Already built'):!legal?(ru?'Мало монет':'Need coins'):(ru?'Строить':'Build');
  return <article className={'court-district-card'+(building&&!legal?' blocked':'')}
    style={{'--district':p.color,'--sky':p.light} as CSSProperties}>
    <div className="district-top"><span>{ru?p.ru:p.en}</span>
      <b title={ru?'Цена':'Cost'}><CourtGlyph name="coins"/>{cost<card.cost&&<s>{card.cost}</s>}{cost}</b>
    </div>
    <div className="court-landmark"><DistrictArt kind={card.kind} template={card.template}/>
      <b title={ru?'Очки':'Points'}><CourtGlyph name="star"/>{card.points}</b>
    </div>
    <strong>{ru?card.name:card.en}</strong>
    {building&&<button className="primary" data-testid={'court-build-'+card.id} disabled={!ready||!legal} onClick={()=>send({type:'COURT_BUILD',cardId:card.id})}>{message}</button>}
    {turn&&g.phase==='income'&&g.canDiscard&&<button className="text-button" disabled={!ready} data-testid={'court-discard-'+card.id} onClick={()=>send({type:'COURT_DISCARD',cardId:card.id})}>{ru?'Сбросить':'Discard'}</button>}
  </article>;
}

function Controller({state,t,session,available,send,name,ru,g}:MatchProps & SharedProps){
  const me=g.players.find(p=>p.id===session.id);
  const turn=session.id===g.currentPlayer&&state.status==='IN_GAME',ready=turn&&available&&!state.paused;
  const finished=g.phase==='finished',choosing=turn&&(g.phase==='draft'||g.phase==='mark');
  const profile=state.players.find(p=>p.id===session.id);
  const drawLabel=g.hand.length===6?(ru?'+1 чертёж':'+1 blueprint'):(ru?'+2 чертежа':'+2 blueprints');
  const opts={g,ru,ready,send};
  useEffect(()=>{
    // Bring a new decision into reach after scrolling through a long hand.
    if(turn)window.scrollTo({top:0,behavior:'instant'});
  },[turn,g.phase,g.round]);
  return <>
    <section className="court-phone-stats">
      <div>{profile&&<PlayerToken p={profile}/>}<span><small>{t.you}</small><b>{name(session.id)}</b></span></div>
      <div><small>{ru?'Монеты':'Coins'}</small><b data-testid="court-coins"><CourtGlyph name="coins"/>{me?.coins}</b></div>
      <div><small>{ru?'Кварталы':'Districts'}</small><b><CourtGlyph name="build"/>{me?.built.length}/{g.goal}</b></div>
      <div><small>{t.score}</small><b><CourtGlyph name="star"/>{me?.score.total}</b></div>
    </section>
    {g.myRole&&<section className="court-own-role" key={g.round+g.myRole}>
      <RoleArt role={g.myRole}/>
      <div><span className="eyebrow">{me?.role?(ru?'Ваша роль':'Your role'):(ru?'Ваша тайная роль':'Your secret role')}</span>
        <h2 data-testid="court-own-role">{title(g.myRole,ru)}</h2>
        <p>{effect(g.myRole,ru)}</p>
      </div>
    </section>}
    {!finished&&<section className="court-controls" key={g.round+g.phase}>
      {state.paused||!turn?<div className="court-wait"><CourtGlyph name={state.paused?'pause':'clock'}/><span>
        {state.paused?t.paused:(ru?'Сейчас ходит ':'Playing now ')}{!state.paused&&<b>{name(g.currentPlayer)}</b>}
      </span></div>:choosing?<ChooseRole {...opts}/>:g.phase==='income'?<>
        <div className="court-income">
          <button className="primary big" disabled={!ready} data-testid="court-income-coins" onClick={()=>send({type:'COURT_INCOME',choice:'coins'})}>
            <CourtGlyph name="coins"/>{ru?'+2 монеты':'+2 coins'}
          </button>
          <button className="secondary big" data-testid="court-income-blueprints" disabled={!ready||!g.canDraw} onClick={()=>send({type:'COURT_INCOME',choice:'blueprints'})}>
            <CourtGlyph name="blueprints"/>{drawLabel}
          </button>
        </div>
        {g.hand.length===7&&<p>{ru?'Чтобы взять чертёж, сначала сбросьте один из руки.':'Discard a blueprint to make room for a new one.'}</p>}
      </>:g.phase==='build'&&<div className="court-build-choice">
        <p>{ru?'Осталось строек':'Builds left'} <b>{g.remainingBuilds}</b></p>
        <button className="secondary" disabled={!ready} data-testid="court-end" onClick={()=>send({type:'COURT_END'})}>{ru?'Закончить ход':'End turn'}</button>
      </div>}
    </section>}
    <section className="court-hand">
      <h2><CourtGlyph name="blueprints"/>{ru?'Мои чертежи':'My blueprints'} <small>{g.hand.length}/7</small></h2>
      <div className="court-district-grid">
        {g.hand.map(card=><Blueprint key={card.id} card={card} me={me} turn={turn} {...opts}/>)}
      </div>
      {!g.hand.length&&<p>{ru?'Чертежи можно взять на этапе дохода.':'Take new blueprints during income.'}</p>}
    </section>
    {Boolean(me?.built.length)&&<section className="court-own-city">
      <h2><CourtGlyph name="build"/>{ru?'Мой город':'My city'}</h2>
      <div className="court-district-grid">{me?.built.map(c=><div key={c.id}>
        <DistrictArt kind={c.kind} template={c.template}/><small>{ru?c.name:c.en} · {c.points}</small>
      </div>)}</div>
    </section>}
  </>;
}

function Results({g,ru,name,winner,reset,review,t}:SharedProps & {winner:string;reset?:()=>void;review:()=>void;t:Copy}){
  return <div className="court-results-overlay">
    <section className="court-results" role="dialog" aria-modal="true" aria-labelledby="court-winner">
      <CourtGlyph name="crown"/>
      <span className="eyebrow">{ru?'Корона достаётся':'The crown goes to'}</span>
      <h2 id="court-winner">{winner}</h2>
      <div className="court-result" aria-hidden="true"><strong>{ru?'Итоги':'Results'}</strong><CourtGlyph name="coins"/><span>{ru?'Бонусы':'Bonuses'}</span><CourtGlyph name="star"/></div>
      {[...g.players].sort((a,b)=>b.score.total-a.score.total||b.coins-a.coins).map(p=>
        <div className={'court-result'+(g.winners.includes(p.id)?' winner':'')} key={p.id}>
          <strong>{name(p.id)}</strong><span>{p.coins}</span>
          <span>{p.score.city} + {p.score.diversity} + {p.score.first}</span><b>{p.score.total}</b>
        </div>
      )}
      <p className="court-result-legend">{ru?'Очки за кварталы + разнообразие + первый завершённый город. При равенстве очков решают монеты.':'District points + diversity + first completed city. Coins break ties.'}</p>
      <button className="primary big" autoFocus data-testid="court-review" onClick={review}>{ru?'Посмотреть города':'Review cities'}</button>
      {reset&&<button className="secondary big" data-testid="court-reset" onClick={reset}>{t.newGame}</button>}
    </section>
  </div>;
}

export function CourtMatch(props:MatchProps){
  const {t,state,session,send,exit}=props;
  const g=state.game!,ru=t===copy.ru,host=session.role==='host';
  const tr=(r:string,e:string)=>ru?r:e;
  const name=(id?:string)=>state.players.find(p=>p.id===id)?.nickname??'—';
  const winner=g.winners.map(name).join(' · ');
  const finished=g.phase==='finished';
  const phaseText=finished?t.finished:state.paused?t.paused:g.phase==='draft'?tr('Тайный выбор роли','Secret role draft'):
    g.phase==='mark'?tr('Выбор цели интриги','Choose a target'):g.phase==='income'?tr('Доход города','City income'):tr('Строительство','Construction');
  const reset=()=>{if(confirm(t.resetConfirm))send({type:'RESET'})};
  const leave=()=>{if(confirm(t.leaveConfirm)){send({type:'LEAVE'});exit()}};
  const [review,setReview]=useState(false);
  useEffect(()=>{if(!finished)setReview(false)},[finished]);
  const shared={g,ru,name};
  return <main className={'court-match '+(host?'court-host':'court-phone')}>
    <header className="court-heading">
      <div className="court-title">
        <span className="eyebrow">Crown &amp; Conspiracy · {state.code}</span>
        <h1 data-testid="game-status">{phaseText}</h1>
      </div>
      <div className="court-heading-info">
        <span>{tr('Раунд','Round')} {g.round}/{g.maxRounds}</span>
        <b data-testid="current-player" hidden={finished} title={name(g.currentPlayer)}>{name(g.currentPlayer)}</b>
        <Countdown deadline={state.deadline} paused={state.paused}/>
      </div>
      <div className="court-heading-actions">
        {finished&&review&&<button className="secondary" onClick={()=>setReview(false)}>{t.results}</button>}
        {host&&<>
          {!finished&&<button className="secondary" onClick={()=>send({type:state.paused?'RESUME':'PAUSE'})}><CourtGlyph name={state.paused?'play':'pause'}/>{state.paused?t.resume:t.pause}</button>}
          <button className="text-button" onClick={reset}>{t.reset}</button>
        </>}
        <button className="text-button" aria-label={t.leave} title={t.leave} onClick={leave}><CourtGlyph name="close"/></button>
      </div>
    </header>
    {host?<Tableau {...shared} players={state.players} winner={winner}/>:<Controller {...props} {...shared}/>}
    {finished&&!review&&<Results {...shared} winner={winner} reset={host?reset:undefined} review={()=>setReview(true)} t={t}/>}
  </main>;
}

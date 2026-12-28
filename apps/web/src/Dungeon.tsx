import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {copy,type Copy} from './i18n';
import {PlayerToken} from './screens';
import {GameIcon} from './GameIcon';
import type {RoomState,Session,RoomAction} from './network';
import type {Card,Monster,PublicDungeon} from '../../../packages/games/loot-betrayal/src/index';
import {DungeonIllustration,artKeyForCard,artKeyForMonster,artKeyForEvent,type ArtKey} from './DungeonIllustrations';
import knight from './art/dungeon-paintings/knight.webp';
import './dungeon.css';

const names={gear:['Снаряжение','Equipment'],boost:['Усиление','Boost'],hex:['Подстава','Sabotage'],aid:['Помощь','Help']} as const;
const logText:Record<string,[string,string]>={
  gear:['Экипировка','Equipped'],boost:['Усиление','Boost'],hex:['Подстава','Sabotage'],aid:['Помощь герою','Help'],
  loot:['Сокровище','Treasure'],trap:['Ловушка','Trap'],monster:['Начало боя','Encounter'],
  pass:['Пропуск','Passed'],win:['Победа','Victory'],lose:['Поражение','Defeat'],retreat:['Отступление','Retreat']
};
type DungeonEvent=PublicDungeon['events'][number];
type DungeonProps={t:Copy;state:RoomState<PublicDungeon>;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void};
type SceneProps={ru:boolean;g:PublicDungeon;playerName:(id?:string)=>string};
type Hero=PublicDungeon['players'][number];

function eventArt(event:DungeonEvent):ArtKey|undefined{
  if(event.key==='trap')return 'trap';
  if(event.key==='loot')return 'treasure';
  if(event.key==='win')return 'victory';
  return artKeyForEvent(event.en);
}
function eventValue(event:DungeonEvent,ru:boolean){
  if(event.key==='win')return (ru?'Ур. ':'Lvl ')+event.value;
  return event.value?'+'+event.value:'';
}

function Countdown({deadline,paused}:{deadline:number|null;paused:boolean}){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    if(!deadline||paused)return;
    setNow(Date.now());
    const id=setInterval(()=>setNow(Date.now()),500);
    return ()=>clearInterval(id);
  },[deadline,paused]);
  if(!deadline)return null;
  const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
  return <span className={'loot-clock'+(seconds<10?' urgent':'')}>{paused?'Ⅱ':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}</span>;
}

export function DungeonArt({monster,kind}:{monster?:Monster;kind?:ArtKey}){
  return <div className="dungeon-art"><DungeonIllustration kind={kind??artKeyForMonster(monster)}/></div>
}

function explanation(card:Card,ru:boolean){
 const p=card.power;
 if(card.kind==='gear')return ru?'Экипируйте до открытия двери. Сила вырастет на '+p+', пока вы не замените предмет.':'Equip before opening the door. Adds '+p+' power until replaced.';
 if(card.kind==='boost')return ru?'Сыграйте перед своим боем. Сила героя вырастет на '+p+' до конца боя.':'Play before your own fight. Gain '+p+' power for this battle.';
 if(card.kind==='hex')return ru?'Подставьте другого героя. Сила его противника вырастет на '+p+'.':'Sabotage another hero by giving the monster '+p+' power.';
 return ru?'Добавьте другому герою '+p+' к силе. Если он победит, вы получите карту.':'Give another hero '+p+' power. Draw a card if that hero wins.';
}

function canUse(card:Card,g:PublicDungeon){
  if(g.phase==='prepare')return card.kind==='gear';
  if(g.phase==='response')return card.kind==='hex'||card.kind==='aid';
  return g.phase==='resolve'&&card.kind==='boost';
}

export function CardFace({card,ru,allowed,compact=false}:{card:Card;ru:boolean;allowed:boolean;compact?:boolean}){
  const title=ru?card.name:card.en;
  const slot=card.slot==='weapon'?(ru?'Оружие':'Weapon'):(ru?'Броня':'Armor');
  return <>
    <div className="loot-card-header">
      <span className="loot-card-type">{card.kind==='gear'?slot:names[card.kind][ru?0:1]}</span>
      <span className="loot-power">+{card.power}</span>
    </div>
    <div className="loot-art-window"><DungeonIllustration kind={artKeyForCard(card)}/></div>
    <div className="loot-card-title"><strong>{compact?title.replace('Подозрительный','Подозри\u00adтельный'):title}</strong></div>
    {compact?<small className="loot-hint">{allowed?(ru?'Можно сыграть':'Playable'):(ru?'Посмотреть':'Inspect')}</small>:
      <><p className="loot-description">{explanation(card,ru)}</p>
        <div className="loot-card-bottom">{card.kind==='gear'?names.gear[ru?0:1]:ru?'Одноразовая':'Single use'}</div></>}
  </>
}

function CardDialog({card,ru,allowed,close,play,replaced}:{card:Card;ru:boolean;allowed:boolean;close:()=>void;play:()=>void;replaced?:Card}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=ref.current!;
    if(!d.open)d.showModal();
    return ()=>{if(d.open)d.close()};
  },[]);
  return <dialog ref={ref} className="loot-dialog" data-testid="dungeon-card-dialog"
    aria-label={ru?card.name:card.en} onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="loot-dialog-body">
      <button type="button" className="loot-close" aria-label={ru?'Закрыть':'Close'} onClick={close}>×</button>
      <div className={'loot-card full-card '+card.kind}><CardFace card={card} ru={ru} allowed={allowed}/></div>
      <p className="loot-dialog-status">{!allowed?(ru?'Эта карта сейчас недоступна':'This card cannot be played now'):
        replaced?(ru?'Заменит «'+replaced.name+'»':'Replaces '+replaced.en)+' (+'+replaced.power+')':
        (ru?'Готово к розыгрышу':'Ready to play')}</p>
      <button className="primary big" data-testid="dungeon-play-card" disabled={!allowed} onClick={play}>{ru?'Сыграть карту':'Play card'}</button>
      <button className="text-button" data-testid="dungeon-close-card" onClick={close}>{ru?'Вернуться к руке':'Back to hand'}</button>
    </div>
  </dialog>
}

// Only public state is passed to the shared screen. A combatant and the player
// answering the encounter need not be the same person.
function HeroList({g,ru,playerName,state}:{state:DungeonProps['state']} & SceneProps){
  return <section className="dungeon-panel dungeon-roster">
    <h2>{ru?'Герои':'Heroes'} <small>{ru?'Цель — ур. ':'Goal · lvl '}{g.target}</small></h2>
    {[...g.players].sort((a,b)=>b.level-a.level).map(p=>{
      const pp=state.players.find(x=>x.id===p.id);
      return <div key={p.id} className={'dungeon-player '+(p.id===g.currentPlayer?'active':'')}>
        {pp&&<PlayerToken p={pp}/>}
        <div><strong>{playerName(p.id)}</strong>
          <small>{ru?'Сила':'Power'} {p.power} · {ru?'Карт':'Cards'} {p.handCount}</small>
          <div className="level-track" aria-hidden="true"><i style={{width:p.level/g.target*100+'%'}}/></div>
        </div>
        <b key={p.level}><small>{ru?'Ур.':'Lvl'}</small>{p.level}</b>
      </div>
    })}
  </section>
}

function Chronicle({g,ru,playerName}:SceneProps){
  return <section className="dungeon-panel dungeon-log"><h2>{ru?'Хроника':'Chronicle'}</h2>
    <div>{g.events.slice().reverse().map((e,i)=>{
      const art=eventArt(e);
      return <div className="dungeon-log-entry" key={i}>
        {art?<DungeonIllustration kind={art}/>:<span aria-hidden="true">{e.key==='pass'||e.key==='retreat'?'↷':<GameIcon id="loot-betrayal"/>}</span>}
        <p><strong>{playerName(e.actor)}</strong> {eventValue(e,ru)}
          <small>{logText[e.key]?.[ru?0:1]}{e.en?' · '+(ru?e.name:e.en):''}</small>
        </p>
      </div>
    })}</div>
    {!g.events.length&&<p>{ru?'Первый герой выбирает снаряжение.':'The first hero is choosing equipment.'}</p>}
  </section>
}

function Vault({hero,g,ru,playerName}:{hero:Hero}&SceneProps){
  const last=g.events.at(-1),art=last&&eventArt(last);
  return <>
    {last&&<div className="vault-news" key={last.actor+':'+last.key+':'+last.en}>
      {art&&<DungeonIllustration kind={art}/>}
      <span>{playerName(last.actor)} · {logText[last.key]?.[ru?0:1]} {eventValue(last,ru)}</span>
    </div>}
    <div className="vault-banner">
      <img src={knight} alt=""/>
      <div>
        <span className="eyebrow">{ru?'У двери':'At the door'}</span>
        <h2>{playerName(hero.id)}</h2>
        <strong>{ru?'Сила':'Power'} {hero.power} · {ru?'Уровень':'Level'} {hero.level}</strong>
      </div>
      <div className="vault-gear">
        {(['weapon','armor'] as const).map(slot=>{
          const item=hero.gear.find(c=>c.slot===slot);
          const title=slot==='weapon'?(ru?'Оружие':'Weapon'):(ru?'Броня':'Armor');
          return <span key={slot} title={item?(ru?item.name:item.en):title}>
            {item?<><DungeonIllustration kind={artKeyForCard(item)}/><b>+{item.power}</b></>:title}
          </span>
        })}
      </div>
    </div>
  </>
}

function Battle({g,playerName,ru}:SceneProps){
  const {monster,heroPower,monsterPower,remaining}=g.combat!;
  const hero=g.players.find(p=>p.id===g.activePlayer)!;
  const last=g.events.at(-1);
  const art=artKeyForEvent(last?.en);
  const strong=heroPower>monsterPower;
  const label=ru?'Сила':'Power';
  return <>
    <div className="arena-label">{ru?'Сражение':'Battle'}</div>
    <div className="arena-stage">
      <div className="arena-combatant hero-piece">
        <img src={knight} alt=""/>
        <div className="combat-title">
          <h2>{playerName(g.activePlayer)}</h2>
          <small>{ru?'Ур.':'Lvl'} {hero.level}{heroPower>hero.power?' · '+(ru?'Бонус +':'Bonus +')+(heroPower-hero.power):''}</small>
        </div>
        <div key={heroPower} className="combat-power"><b data-testid="dungeon-hero-power">{heroPower}</b><span>{label}</span></div>
      </div>
      <span className="arena-versus" aria-label={ru?'против':'versus'}>VS</span>
      <div className="arena-combatant monster-piece">
        <DungeonArt monster={monster}/>
        <div className="combat-title">
          <h2>{ru?monster.name:monster.en}</h2>
          <small>{ru?'Трофеи':'Loot'} {monster.reward}{monsterPower>monster.power?' · '+(ru?'Бонус +':'Bonus +')+(monsterPower-monster.power):''}</small>
        </div>
        <div key={monsterPower} className="combat-power"><b data-testid="dungeon-monster-power">{monsterPower}</b><span>{label}</span></div>
      </div>
    </div>
    <div className="battle-summary">
      <div className="battle-meter" aria-hidden="true"><i style={{width:heroPower/(heroPower+monsterPower)*100+'%'}}/></div>
      {art&&last?<div className="arena-played" key={last.en+':'+heroPower+':'+monsterPower}>
        <DungeonIllustration kind={art}/><span><b>{playerName(last.actor)}</b> · {ru?last.name:last.en}</span>
        <strong className={last.key==='hex'?'monster-gain':''}>+{last.value}</strong>
      </div>:<p>{strong?(ru?'Герой сильнее':'The hero leads'):heroPower===monsterPower?
        (ru?'При равной силе побеждает монстр':'The monster wins ties'):(ru?'Монстр сильнее':'The monster leads')}</p>}
      <small>{g.phase==='response'?(ru?'Осталось решений — ':'Decisions remaining · ')+remaining:
        ru?'Герой может усилиться, сразиться или отступить.':'The hero can boost, fight or retreat.'}</small>
    </div>
  </>
}

function Stage({state,...props}:{state:DungeonProps['state']} & SceneProps){
  const {g,ru,playerName}=props;
  const hero=g.players.find(p=>p.id===g.activePlayer)!;
  return <div className="dungeon-main-grid">
    <section className={'dungeon-arena '+(g.combat?'in-combat':'at-door')}>
      <div className="vault-flames" aria-hidden="true">{Array.from({length:14},(_,i)=>
        <i key={i} style={{'--spark':i,'--side':i%2===0?'10%':'90%'} as CSSProperties}/>)}</div>
      {g.combat?<Battle {...props}/>:<Vault {...props} hero={hero}/>}
      {state.paused&&<div className="vault-paused">{ru?'Пауза':'Paused'}</div>}
    </section>
    <aside className="dungeon-side">
      <HeroList g={g} ru={ru} playerName={playerName} state={state}/>
      <Chronicle {...props}/>
    </aside>
  </div>
}

function Hand({g,ru,me,send,turn,ready,playerName,paused}:{me:Hero;send:DungeonProps['send'];turn:boolean;ready:boolean;paused:boolean}&SceneProps){
  const [selected,setSelected]=useState<string|null>(null);
  const inspected=g.hand.find(c=>c.id===selected);
  const actionable=ready&&!!inspected&&canUse(inspected,g);
  const {combat}=g;
  const playable=g.hand.filter(card=>canUse(card,g)).length;
  useEffect(()=>{if(selected&&!inspected)setSelected(null)},[selected,inspected]);
  const prompt=!turn?(ru?'Сейчас решает '+playerName(g.currentPlayer):playerName(g.currentPlayer)+' is deciding'):
    g.phase==='prepare'?(playable?(ru?'Сначала можно надеть снаряжение.':'You can equip gear first.'):(ru?'За дверью монстр, сокровище или ловушка.':'A monster, treasure or trap awaits.')):
    g.phase==='response'?(playable?(ru?'Сыграйте помощь или подставу.':'Play help or sabotage.'):(ru?'В руке нет помощи или подставы.':'No help or sabotage in hand.')):
    combat&&combat.heroPower>combat.monsterPower?(ru?'Вы сильнее. Победа даст уровень и добычу.':'You lead. Win a level and loot.'):
    (ru?'Для победы нужна сила '+((combat?.monsterPower??0)+1)+'. Отступление даёт карту.':'You need '+((combat?.monsterPower??0)+1)+' power. Retreat to draw a card.');
  return <>
    <section className="phone-stats">
      <div><small>{ru?'Вы':'You'}</small><strong>{playerName(me.id)}</strong></div>
      <div><small>{ru?'Уровень':'Level'}</small><strong>{me.level}/{g.target}</strong></div>
      <div><small>{ru?'Сила':'Power'}</small><strong>{me.power}</strong></div>
    </section>
    {combat&&<section className="phone-battle">
      <img src={knight} alt=""/><div><h2>{playerName(g.activePlayer)}</h2><b>{combat.heroPower}</b></div>
      <span>VS</span>
      <div><h2>{ru?combat.monster.name:combat.monster.en}</h2><b>{combat.monsterPower}</b></div>
      <DungeonArt monster={combat.monster}/>
    </section>}
    <section className="dungeon-hand">
      <header><h2>{ru?'Мои карты':'My hand'} <small>{g.hand.length}/7</small></h2>
        <span>{ready&&playable?(ru?'Можно сыграть · ':'Playable · ')+playable:(ru?'Коснитесь для просмотра':'Tap to inspect')}</span>
      </header>
      <div className={g.hand.length>=5?"loot-hand-grid many":"loot-hand-grid"} data-count={g.hand.length}>
        {g.hand.map(card=>{
          const allowed=ready&&canUse(card,g);
          return <button type="button" className={'loot-card '+card.kind+(allowed?' can-play':' is-locked')}
            key={card.id} data-testid={'dungeon-card-'+card.id} data-playable={allowed}
            aria-label={(ru?card.name:card.en)+' +'+card.power+(allowed?(ru?', можно сыграть':', playable'):'')}
            onClick={()=>setSelected(card.id)}><CardFace card={card} ru={ru} allowed={allowed} compact/></button>
        })}
      </div>
      {!g.hand.length&&<p>{ru?'В руке пока нет карт.':'Your hand is empty.'}</p>}
      {!!me.gear.length&&<div className="equipped"><h3>{ru?'Экипировано':'Equipped'}</h3>
        {me.gear.map(c=><span key={c.id}><DungeonIllustration kind={artKeyForCard(c)}/>{ru?c.name:c.en} <b>+{c.power}</b></span>)}
      </div>}
    </section>
    <section className="phone-action">
      <p aria-live="polite">{paused?(ru?'Игра на паузе':'Game paused'):prompt}</p>
      {turn&&g.phase==='prepare'&&<button className="primary big" disabled={!ready} data-testid="dungeon-open" onClick={()=>send({type:'DUNGEON_OPEN'})}>{ru?'Открыть дверь':'Open the door'} →</button>}
      {turn&&g.phase==='response'&&<button className="secondary big" disabled={!ready} data-testid="dungeon-pass" onClick={()=>send({type:'DUNGEON_PASS'})}>{ru?'Не вмешиваться':'Pass'}</button>}
      {turn&&g.phase==='resolve'&&<div className="battle-actions">
        <button className="primary big" disabled={!ready} data-testid="dungeon-fight" onClick={()=>send({type:'DUNGEON_FIGHT'})}>{ru?'Сражаться':'Fight'}</button>
        <button className="secondary big" disabled={!ready} data-testid="dungeon-retreat" onClick={()=>send({type:'DUNGEON_RETREAT'})}>{ru?'Отступить':'Retreat'}</button>
      </div>}
    </section>
    {inspected&&<CardDialog card={inspected} ru={ru} allowed={actionable}
      replaced={me.gear.find(c=>c.slot===inspected.slot)}
      close={()=>setSelected(null)}
      play={()=>{if(actionable&&send({type:'DUNGEON_CARD',cardId:inspected.id}))setSelected(null)}}/>}
  </>
}

export function DungeonMatch({t,state,session,available,send,exit}:DungeonProps){
  const g=state.game!,ru=t===copy.ru,host=session.role==='host';
  const me=g.players.find(p=>p.id===session.id),turn=g.currentPlayer===session.id&&state.status==='IN_GAME';
  const playerName=(id?:string)=>state.players.find(p=>p.id===id)?.nickname??'—';
  const finished=g.phase==='finished';
  const leave=()=>{if(confirm(t.leaveConfirm)){send({type:'LEAVE'});exit()}};
  const reset=()=>{if(confirm(t.resetConfirm))send({type:'RESET'})};
  const phaseLabel=finished?t.finished:state.paused?t.paused:!host&&!turn?t.otherTurn:
    g.phase==='prepare'?(ru?'У двери подземелья':'At the dungeon door'):
    g.phase==='response'?(ru?'Помочь или подставить?':'Help or sabotage?'):(ru?'Сражаться или отступить?':'Fight or retreat?');
  return <main className={'dungeon-match '+(host?'dungeon-host':'dungeon-phone')}>
    <header className="dungeon-heading">
      <div className="vault-title"><span className="eyebrow">Loot &amp; Betrayal · {state.code}</span>
        <h1 data-testid="game-status">{phaseLabel}</h1>
      </div>
      <div className="vault-turn">
        <span>{ru?'Раунд':'Round'} {g.round}</span>
        <strong data-testid="current-player">{playerName(g.currentPlayer)}</strong>
      </div>
      <Countdown deadline={state.deadline} paused={state.paused}/>
      <div className="dungeon-heading-actions">
        {host&&!finished&&<><button className="secondary" onClick={()=>send({type:state.paused?'RESUME':'PAUSE'})}>{state.paused?t.resume:t.pause}</button>
          <button className="text-button" data-testid="room-reset" onClick={reset}>{t.reset}</button></>}
        <button className="text-button loot-exit" aria-label={t.leave} title={t.leave} onClick={leave}>×</button>
      </div>
    </header>
    {finished?<section className="dungeon-victory">
      <DungeonIllustration kind="victory"/>
      <span className="eyebrow">{ru?'Победитель':'Winner'}</span>
      <h2>{playerName(g.winner??undefined)}</h2>
      <HeroList g={g} ru={ru} playerName={playerName} state={state}/>
      {host?<button className="primary big" data-testid="room-reset" onClick={reset}>{t.newGame}</button>:
        <button className="secondary big" onClick={leave}>{t.leave}</button>}
    </section>:host?<Stage state={state} g={g} ru={ru} playerName={playerName}/>:
      me&&<Hand g={g} ru={ru} me={me} turn={turn} paused={state.paused}
        ready={turn&&available&&!state.paused} send={send} playerName={playerName}/>}
  </main>
}

import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {copy,type Copy} from './i18n';
import {PlayerToken} from './screens';
import {GameIcon} from './GameIcon';
import type {RoomState,Session,RoomAction} from './network';
import {useCountdown} from './serverClock';
import {gearSlots,type Card,type Monster,type PublicDungeon,type GearSlot} from '../../../packages/games/loot-betrayal/src/index';
import {DungeonIllustration,artKeyForCard,artKeyForMonster,artKeyForEvent,type ArtKey,type CardArtIdentity} from './DungeonIllustrations';
import knight from './art/dungeon-paintings/knight.webp';
import {battleOutlook, gearOutlook} from './dungeonOutlook';
import {encounterOptions, encounterArt, encounterLog} from './dungeonEncounters';
import './dungeon.css';

const slots:Record<GearSlot,[string,string]>={weapon:['Оружие','Weapon'],armor:['Броня','Armor'],head:['Голова','Head'],boots:['Обувь','Footwear'],charm:['Талисман','Charm'],role:['Роль','Role']};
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

function eventIdentity(event:DungeonEvent):CardArtIdentity|undefined{
  if(event.encounter)return {family:'encounter',name:event.encounter};
  if(!event.en)return undefined;
  if(event.key==='trap'||event.key==='loot')return {family:'door',name:event.en};
  if(event.key==='monster'||event.key==='win'||event.key==='lose')return {family:'monster',name:event.en};
  if(['gear','boost','hex','aid'].includes(event.key))return {family:'hand',name:event.en};
  return undefined;
}
function eventArt(event:DungeonEvent):ArtKey|undefined{
  if(event.encounter)return encounterArt[event.encounter];
  if(event.key==='trap')return 'trap';
  if(event.key==='loot')return 'treasure';
  if(event.key==='win'||event.key==='monster'||event.key==='lose')return artKeyForEvent(event.en)??(event.key==='win'?'victory':'door');
  return event.art??artKeyForEvent(event.en);
}
function eventValue(event:DungeonEvent,ru:boolean){
  if(event.encounter)return event.value?(event.key==='encounter_sanctuary_risk'?(ru?'Всего карт взято: ':'Total cards drawn: '):(ru?'Карт взято: ':'Cards drawn: '))+event.value:'';
  if(event.key==='win')return (ru?'Ур. ':'Lvl ')+event.value;
  if(event.key==='loot')return '+'+(event.value??2)+(ru?' карт':' cards');
  if(event.key==='trap'){const n=event.value??1;if(!n)return ru?'Без потерь':'No loss';const effect=event.effect??'level';return '−'+n+(effect==='hand'?(ru?' карт':' cards'):effect==='gear'?(ru?' снаряжение':' gear'):(ru?' ур.':' lvl'));}
  if(event.key==='retreat')return ru?'+1 карта':'+1 card';
  return event.value?'+'+event.value:'';
}

function eventLabel(event:DungeonEvent,ru:boolean){return event.encounter?encounterLog(event.key,ru):logText[event.key]?.[ru?0:1]}

function Countdown({deadline,paused}:{deadline:number|null;paused:boolean}){
  const seconds=useCountdown(deadline,paused);
  if(!deadline)return null;
  return <span className={'loot-clock'+(seconds<10?' urgent':'')}>{paused?'Ⅱ':Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')}</span>;
}

export function DungeonArt({monster,kind}:{monster?:Monster;kind?:ArtKey}){
  return <div className="dungeon-art"><DungeonIllustration kind={kind??artKeyForMonster(monster)} identity={monster?{family:'monster',name:monster.en}:undefined}/></div>
}

function explanation(card:Card,ru:boolean){
 const p=card.power;
 if(card.kind==='gear'){
  const base=ru?'Экипируйте до открытия двери. Постоянная сила +'+p+'.':'Equip before opening the door. Permanent power +'+p+'.';
  const traits={scout:['Не теряете уровень от ловушек.','Level traps do not lower your level.'],guardian:['Ловушки не ломают снаряжение.','Equipment traps cannot destroy your gear.'],merchant:['За найденный клад берёте ещё 1 карту.','Draw 1 extra card when finding treasure.'],packer:['Ловушки не отнимают карты из руки.','Hand traps cannot discard your cards.']};
  return card.trait?base+' '+traits[card.trait][ru?0:1]:base;
 }
 const base=card.kind==='boost'?(ru?'В своём бою: сила +'+p+'.':'Your battle: power +'+p+'.'):card.kind==='hex'?(ru?'Усильте чужого монстра на '+p+'.':'Give another hero’s monster +'+p+' power.'):(ru?'Помогите другому герою: +'+p+'. Возьмите карту, если он победит.':'Give another hero +'+p+' power. Draw a card if they win.');
 return base+(card.effect==='draw'?(ru?' Сразу возьмите 1 карту.':' Immediately draw 1 card.'):card.effect==='discard'?(ru?' Герой сбрасывает старейшую карту, если она есть.':' The hero discards their oldest card, if any.'):'');
}

function canUse(card:Card,g:PublicDungeon){
  if(g.phase==='prepare')return card.kind==='gear';
  if(g.phase==='response')return card.kind==='hex'||card.kind==='aid';
  return g.phase==='resolve'&&card.kind==='boost';
}

export function CardFace({card,ru,allowed,compact=false}:{card:Card;ru:boolean;allowed:boolean;compact?:boolean}){
  const title=ru?card.name:card.en;
  const slot=slots[card.slot??'armor'][ru?0:1];
  return <>
    <div className="loot-card-header">
      <span className="loot-card-type">{card.kind==='gear'?slot:names[card.kind][ru?0:1]}</span>
      <span className="loot-power">+{card.power}</span>
    </div>
    <div className="loot-art-window"><DungeonIllustration kind={artKeyForCard(card)} identity={{family:'hand',name:card.en}}/>{(card.effect||card.trait)&&<span className="loot-effect-tag">{card.effect==='draw'?(ru?'＋1 карта':'＋1 card'):card.effect==='discard'?(ru?'Сброс':'Discard'):(ru?'Особая роль':'Special role')}</span>}</div>
    <div className="loot-card-title"><strong>{compact?title.replace('Подозрительный','Подозри\u00adтельный'):title}</strong></div>
    {compact?<small className="loot-hint">{card.effect==='draw'?(ru?'＋1 карта · ':'＋1 card · '):card.effect==='discard'?(ru?'Сброс · ':'Discard · '):card.trait?(ru?'Защита/бонус · ':'Perk · '):''}{allowed?(ru?'Можно сыграть':'Playable'):card.kind==='gear'?(ru?'До двери':'Before door'):card.kind==='boost'?(ru?'Мой бой':'My fight'):(ru?'Чужой бой':'Rival’s fight')}</small>:
      <><p className="loot-description">{explanation(card,ru)}</p>
        <div className="loot-card-bottom">{card.kind==='gear'?names.gear[ru?0:1]:ru?'Одноразовая':'Single use'}</div></>}
  </>
}

function CardImpact({card,ru,me,g,allowed}:{card:Card;ru:boolean;me:Hero;g:PublicDungeon;allowed:boolean}){
  if(!allowed){
    const when=card.kind==='gear'?(ru?'В свой ход до открытия двери.':'On your turn before opening the door.'):
      card.kind==='boost'?(ru?'В своём бою после ответов друзей.':'In your battle after the others reply.'):
        (ru?'Во время своего ответа в чужом бою.':'On your reply in another hero’s battle.');
    return <p className="loot-dialog-status">{when}</p>;
  }
  if(card.kind==='gear'){
    const {replaced,power,delta}=gearOutlook(me,card);
    return <div className="loot-dialog-status" data-testid="dungeon-forecast">
      <b className={delta<0?'negative':''}>{ru?'Сила ':'Power '}{me.power} → {power}</b>
      {replaced&&<span>{ru?'В сброс уйдёт «'+replaced.name+'»':replaced.en+' will be discarded'} (+{replaced.power})</span>}
    </div>;
  }
  if(!g.combat)return null;
  const {hero,monster,winning,needed}=battleOutlook(g.combat,card);
  return <div className="loot-dialog-status" data-testid="dungeon-forecast">
    <b>{ru?'После карты ':'After playing '}{hero} {ru?'против':'vs'} {monster}</b>
    <span>{winning?(ru?'Герой впереди':'Hero leads'):hero===monster?
      (ru?'Ничья в пользу монстра':'The monster wins ties'):
      (ru?'Герою не хватает силы · ':'Hero still needs ')+needed}
      {g.phase==='response'&&(ru?'. Герой ещё может усилиться.':'. The hero may still boost.')}</span>
  </div>;
}

function CardDialog({card,ru,allowed,close,play,g,me}:{card:Card;ru:boolean;allowed:boolean;close:()=>void;play:()=>void;g:PublicDungeon;me:Hero}){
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
      <CardImpact card={card} ru={ru} allowed={allowed} g={g} me={me}/>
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
    {g.catalog&&<p className="dungeon-deck-count" data-testid="dungeon-catalog">{g.catalog.total} {ru?'карт в наборе':'cards in set'} · {g.doorsCount} {ru?'дверей':'doors'} · {g.deckCount} {ru?'в колоде':'in deck'}</p>}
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
        {art?<DungeonIllustration kind={art} identity={eventIdentity(e)}/>:<span aria-hidden="true">{e.key==='pass'||e.key==='retreat'?'↷':<GameIcon id="loot-betrayal"/>}</span>}
        <p><strong>{playerName(e.actor)}</strong> {eventValue(e,ru)}
          <small>{eventLabel(e,ru)}{e.en?' · '+(ru?e.name:e.en):''}</small>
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
      {art&&<DungeonIllustration kind={art} identity={eventIdentity(last)}/>}
      <span>{playerName(last.actor)} · {eventLabel(last,ru)} {eventValue(last,ru)}</span>
    </div>}
    <div className="vault-banner">
      <img src={knight} alt=""/>
      <div>
        <span className="eyebrow">{ru?'У двери':'At the door'}</span>
        <h2>{playerName(hero.id)}</h2>
        <strong>{ru?'Сила':'Power'} {hero.power} · {ru?'Уровень':'Level'} {hero.level}</strong>
      </div>
      <div className="vault-gear">
        {gearSlots.map(slot=>{
          const item=hero.gear.find(c=>c.slot===slot);
          const title=slots[slot][ru?0:1];
          return <span key={slot} title={item?(ru?item.name:item.en):title}>
            {item?<><DungeonIllustration kind={artKeyForCard(item)} identity={{family:'hand',name:item.en}}/><b>+{item.power}</b></>:title}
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
  const art=last&&['gear','boost','hex','aid'].includes(last.key)?eventArt(last):undefined;
  const {winning:strong,needed}=battleOutlook(g.combat!);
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
        <DungeonIllustration kind={art} identity={eventIdentity(last)}/><span><b>{playerName(last.actor)}</b> · {ru?last.name:last.en}</span>
        <strong className={last.key==='hex'?'monster-gain':''}>+{last.value}</strong>
      </div>:<p>{strong?(ru?'Герой сильнее':'The hero leads'):heroPower===monsterPower?
        (ru?'При равной силе побеждает монстр':'The monster wins ties'):(ru?'Монстр сильнее':'The monster leads')}</p>}
      <small>{g.phase==='response'?(ru?'Ответов осталось · ':'Replies left · ')+remaining+' · ':''}
        {strong?(ru?'За победу +1 уровень и добыча':'Win a level and loot'):
          (ru?'Герою нужно ещё ':'Hero needs ')+needed+(ru?' к силе':' more power')}</small>
    </div>
  </>
}

function Encounter({g,ru,playerName,send,ready=false,turn=false}:{send?:DungeonProps['send'];ready?:boolean;turn?:boolean}&SceneProps){
  const e=g.encounter!;
  const options=encounterOptions(e,ru,turn?g.hand.at(0):undefined);
  return <section className="dungeon-encounter" data-testid="dungeon-encounter">
    <div className="encounter-title">
      <DungeonIllustration kind={encounterArt[e.id]} identity={{family:'encounter',name:e.id}}/>
      <div><span className="eyebrow">{ru?'Событие за дверью':'Door event'}</span><h2>{ru?e.name:e.en}</h2><p>{options.intro}</p></div>
    </div>
    <div className="encounter-options">
      {(['safe','risk'] as const).map(choice=>{
        const option=options[choice],disabled=choice==='risk'&&!e.canRisk;
        const contents=<><b>{option.title}</b><span>{option.effect}</span>{disabled&&<small>{options.unavailable}</small>}</>;
        return send&&turn?<button key={choice} type="button" className={'encounter-option '+choice} data-testid={'dungeon-choice-'+choice} disabled={!ready||disabled} onClick={()=>send({type:'DUNGEON_CHOICE',choice})}>{contents}</button>:
          <div key={choice} className={'encounter-option '+choice+(disabled?' unavailable':'')}>{contents}</div>
      })}
    </div>
    {turn&&<p className="encounter-wait">{ru?'Лимит руки — 7 карт. Лишние вытеснят самые старые.':'Hand limit: 7 cards. Extra cards replace the oldest.'}</p>}
    {!turn&&<p className="encounter-wait">{ru?'Выбирает ':'Choosing: '}{playerName(g.activePlayer)}</p>}
    {send&&turn&&!ready&&<p className="encounter-wait">{ru?'Ожидание соединения или пауза':'Waiting for connection or pause'}</p>}
  </section>
}

function Stage({state,...props}:{state:DungeonProps['state']} & SceneProps){
  const {g,ru,playerName}=props;
  const hero=g.players.find(p=>p.id===g.activePlayer)!;
  return <div className="dungeon-main-grid">
    <section className={'dungeon-arena '+(g.combat?'in-combat':g.encounter?'in-encounter':'at-door')}>
      <div className="vault-flames" aria-hidden="true">{Array.from({length:14},(_,i)=>
        <i key={i} style={{'--spark':i,'--side':i%2===0?'10%':'90%'} as CSSProperties}/>)}</div>
      {g.combat?<Battle {...props}/>:g.encounter?<Encounter {...props}/>:<Vault {...props} hero={hero}/>}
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
  useEffect(()=>{if(selected&&(!inspected||g.phase==='encounter'))setSelected(null)},[selected,inspected,g.phase]);
  const outlook=combat&&battleOutlook(combat);
  const winLevel=me.level+1;
  const reward=combat?.monster.reward??0;
  const fighting=turn&&g.phase==='resolve'&&combat&&outlook;
  const last=g.events.at(-1);
  const mayFinish=g.players.find(hero=>hero.id===g.activePlayer)!.level+1>=g.target;
  const responseHint=!playable?(ru?'Нет помощи или подставы. Можно пропустить.':'No help or sabotage in hand. Pass to continue.'):
    mayFinish?(ru?'Если герой победит, он выиграет партию.':'Winning this battle would win the hero the game.'):
    g.hand.some(c=>c.kind==='aid')?(ru?'Помогите герою и получите карту, если он победит.':'Help the hero to draw a card if they win.'):
    (ru?'Подстава усилит монстра. Можно пропустить.':'Sabotage boosts the monster. You can also pass.');
  const waiting=last?.actor===me.id&&g.phase==='prepare'?
    last.encounter?eventLabel(last,ru)+' · '+(ru?last.name:last.en)+(last.value?' · '+eventValue(last,ru):'')+'. ':
    last.key==='trap'?eventLabel(last,ru)+' · '+eventValue(last,ru)+'. ':last.key==='lose'?(ru?'Теперь ваш уровень ':'Your level is now ')+me.level+'. ':
    last.key==='win'||last.key==='loot'||last.key==='retreat'?logText[last.key][ru?0:1]+' · '+eventValue(last,ru)+'. ':'':'';
  const prompt=!turn?waiting+(ru?'Сейчас решает '+playerName(g.currentPlayer):playerName(g.currentPlayer)+' is deciding'):
    g.phase==='prepare'?(playable?(ru?'До двери можно сменить предметы или роль.':'Equip gear or change roles before opening.'):(ru?'За дверью монстр, клад, ловушка или событие.':'A monster, treasure, trap or event awaits.')):
    g.phase==='response'?responseHint:
    g.phase==='encounter'?(ru?'Выберите один из вариантов. После этого ход перейдёт дальше.':'Choose an option to finish your turn.'):
    outlook?.winning?(ru?'За победу '+reward+(reward===1?' карта.':' карты.'):'Win '+reward+(reward===1?' card.':' cards.')):
    (outlook?.hero===outlook?.monster?(ru?'Ничья за монстром. ':'Monster wins ties. '):'')+
      (ru?'Нужно ещё +':'Need +')+(outlook?.needed??0)+(ru?' к силе':' power')+
      (playable?(ru?'. Можно сыграть усиления.':'. You can play boosts.'):(ru?'. Усилений нет.':'. No boosts in hand.'));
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
    {g.encounter?<Encounter g={g} ru={ru} playerName={playerName} turn={turn} ready={ready} send={send}/>:<section className="dungeon-hand">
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
        {me.gear.map(c=><span key={c.id}><DungeonIllustration kind={artKeyForCard(c)} identity={{family:'hand',name:c.en}}/>{ru?c.name:c.en} <b>+{c.power}</b></span>)}
      </div>}
    </section>}
    <section className="phone-action">
      <p aria-live="polite">{paused?(ru?'Игра на паузе':'Game paused'):prompt}</p>
      {turn&&g.phase==='prepare'&&<button className="primary big" disabled={!ready} data-testid="dungeon-open" onClick={()=>send({type:'DUNGEON_OPEN'})}>{ru?'Открыть дверь':'Open the door'} →</button>}
      {turn&&g.phase==='response'&&<button className="secondary big" disabled={!ready} data-testid="dungeon-pass" onClick={()=>send({type:'DUNGEON_PASS'})}>{ru?'Не вмешиваться':'Pass'}</button>}
      {fighting&&<div className="battle-actions" data-winning={fighting.winning}>
        <button className="primary big" disabled={!ready} data-testid="dungeon-fight" onClick={()=>send({type:'DUNGEON_FIGHT'})}>
          {ru?'Сражаться':'Fight'}
          <small>{fighting.winning?(winLevel>=g.target?(ru?'Победа в игре':'Win the game'):(ru?'Уровень ':'Level ')+winLevel):
            (ru?'Поражение · ур. ':'Loss · lvl ')+Math.max(1,me.level-1)}</small>
        </button>
        <button className="secondary big" disabled={!ready} data-testid="dungeon-retreat" onClick={()=>send({type:'DUNGEON_RETREAT'})}>
          {ru?'Отступить':'Retreat'}<small>{ru?'Ур. '+me.level+' и +1 карта':'Lvl '+me.level+' and +1 card'}</small>
        </button>
      </div>}
    </section>
    {inspected&&<CardDialog card={inspected} ru={ru} allowed={actionable}
      g={g} me={me}
      close={()=>setSelected(null)}
      play={()=>{if(actionable&&send({type:'DUNGEON_CARD',cardId:inspected.id}))setSelected(null)}}/>}
  </>
}

export function DungeonMatch({t,state,session,available,send,exit}:DungeonProps){
  const g=state.game!,ru=t===copy.ru,host=session.role==='host';
  const me=g.players.find(p=>p.id===session.id),turn=g.currentPlayer===session.id&&state.status==='IN_GAME';
  const playerName=(id?:string)=>state.players.find(p=>p.id===id)?.nickname??'—';
  const finished=g.phase==='finished';
  const reset=()=>{if(confirm(t.resetConfirm))send({type:'RESET'})};
  const phaseNumber=g.phase==='prepare'?1:g.phase==='response'||g.phase==='encounter'?2:3;
  const phaseLabel=finished?t.finished:state.paused?t.paused:!host&&!turn?t.otherTurn:
    g.phase==='prepare'?(ru?'У двери подземелья':'At the dungeon door'):
    g.phase==='response'?(ru?'Помочь или подставить?':'Help or sabotage?'):
    g.phase==='encounter'?(ru?'Выберите исход события':'Choose an event outcome'):(ru?'Сражаться или отступить?':'Fight or retreat?');
  return <main className={'dungeon-match '+(host?'dungeon-host':'dungeon-phone')}>
    <header className="dungeon-heading">
      <div className="vault-title"><span className="eyebrow">Loot &amp; Betrayal · {state.code}{!finished&&<span className="vault-step">{(ru?'Шаг ':'Step ')+phaseNumber+(g.phase==='encounter'?'/2':'/3')}</span>}</span>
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
        <button className="text-button loot-exit" aria-label={t.leave} title={t.leave} onClick={exit}>×</button>
      </div>
    </header>
    {finished?<section className="dungeon-victory">
      <DungeonIllustration kind="victory"/>
      <span className="eyebrow">{ru?'Победитель':'Winner'}</span>
      <h2>{playerName(g.winner??undefined)}</h2>
      <HeroList g={g} ru={ru} playerName={playerName} state={state}/>
      {host?<button className="primary big" data-testid="room-reset" onClick={reset}>{t.newGame}</button>:
        <button className="secondary big" onClick={exit}>{t.leave}</button>}
    </section>:host?<Stage state={state} g={g} ru={ru} playerName={playerName}/>:
      me&&<Hand g={g} ru={ru} me={me} turn={turn} paused={state.paused}
        ready={turn&&available&&!state.paused} send={send} playerName={playerName}/>}
  </main>
}

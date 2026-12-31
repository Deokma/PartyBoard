import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {copy,type Copy} from './i18n';
import {PlayerToken} from './screens';
import {GameIcon} from './GameIcon';
import type {RoomState,Session,RoomAction} from './network';
import {useCountdown} from './serverClock';
import {gearSlots,type Card,type Monster,type PublicDungeon,type GearSlot} from '../../../packages/games/loot-betrayal/src/index';
import {DungeonIllustration,artKeyForCard,artKeyForMonster,artKeyForEvent,type ArtKey,type CardArtIdentity} from './DungeonIllustrations';
import {DungeonHeroPortrait} from './DungeonHeroes';
import {DungeonGearTrade} from './DungeonGearTrade';
import {resolveDungeonHeroes,type Player} from '../../../packages/protocol/src/index';
import {describeAbility,abilityBonus,type Ability} from '../../../packages/games/loot-betrayal/src/abilities';
import {battleOutlook, gearOutlook} from './dungeonOutlook';
import {encounterOptions, encounterArt, encounterLog} from './dungeonEncounters';
import './dungeon.css';

const slots:Record<GearSlot,[string,string]>={weapon:['Оружие','Weapon'],armor:['Броня','Armor'],head:['Голова','Head'],boots:['Обувь','Footwear'],charm:['Талисман','Charm'],role:['Роль','Role']};
const names={gear:['Снаряжение','Equipment'],boost:['Усиление','Boost'],hex:['Подстава','Sabotage'],aid:['Помощь','Help']} as const;
const logText:Record<string,[string,string]>={
  gear:['Экипировка','Equipped'],boost:['Усиление','Boost'],hex:['Подстава','Sabotage'],aid:['Помощь герою','Help'],
  loot:['Сокровище','Treasure'],trap:['Ловушка','Trap'],monster:['Начало боя','Encounter'],
  trade_offer:['Запрос обмена','Exchange offered'],trade_complete:['Обмен состоялся','Gear exchanged'],trade_decline:['Обмен отклонён','Exchange declined'],trade_cancel:['Обмен отменён','Exchange canceled'],trade_expired:['Запрос обмена истёк','Exchange expired'],pass:['Пропуск','Passed'],win:['Победа','Victory'],lose:['Поражение','Defeat'],retreat:['Отступление','Retreat']
};
type DungeonEvent=PublicDungeon['events'][number];
type DungeonProps={t:Copy;state:RoomState<PublicDungeon>;session:Session;available:boolean;send:(a:RoomAction)=>boolean;exit:()=>void};
type SceneProps={ru:boolean;g:PublicDungeon;playerName:(id?:string)=>string;heroFor:(id?:string)=>Player|undefined};
function Portrait({player,className}:{player?:Player;className?:string}){return <DungeonHeroPortrait hero={player?.dungeonHero} color={player?.color} className={className}/>;}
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
function abilityLabel(ability:Ability|undefined,ru:boolean){
 const tags:Partial<Record<Ability,[string,string]>>={pairArmor:['Комплект +1','Armor +1'],pairHead:['Комплект +1','Headgear +1'],pairBoots:['Комплект +1','Footwear +1'],novice:['Ур. 1–3 +2','Lvl 1–3 +2'],veteran:['Ур. 4+ +2','Lvl 4+ +2'],undeadHunter:['Скелеты +3','Skeletons +3'],dragonHunter:['Драконы +3','Dragons +3'],treasureSense:['Клад +1','Loot +1'],wardLevel:['Защита ур.','Lvl ward'],wardHand:['Защита руки','Hand ward'],wardGear:['Защита вещей','Gear ward'],draw:['＋1 карта','＋1 card'],discard:['Сброс','Discard'],weaken:['Монстр −2','Monster −2'],comeback:['Камбэк +2','Comeback +2'],guard:['Страховка','Guard'],salvage:['Отход +1','Retreat +1'],plunder:['Добыча +1','Loot +1'],sap:['Герой −2','Hero −2'],tax:['Добыча −1','Loot −1'],doubleAid:['Помощнику ×2','Helper ×2']};
 return ability?tags[ability]?.[ru?0:1]:undefined;
}
function outcomeText(event:DungeonEvent,ru:boolean){
 const o=event.outcome;if(!o)return '';
 const parts:string[]=[];
 if(o.reward!==undefined)parts.push((ru?'Добыча: ':'Loot: ')+o.reward);
 if(o.helperDraw)parts.push((ru?'Помощники получили: ':'Helpers received: ')+o.helperDraw);
 if(o.draw!==undefined)parts.push((ru?'Взято карт: ':'Cards drawn: ')+o.draw);
 if(o.discard!==undefined)parts.push((ru?'Сброшено карт: ':'Cards discarded: ')+o.discard);
 if(o.lostGear)parts.push(ru?'Потерян предмет':'Gear lost');
 if(o.lostLevel!==undefined)parts.push((ru?'Потеря уровня: ':'Levels lost: ')+o.lostLevel);
 if(o.guarded)parts.push(ru?'Защита сработала':'Guard activated');
 if(o.rewardChange!==undefined)parts.push((ru?'Добыча: ':'Loot: ')+(o.rewardChange>0?'+':'')+o.rewardChange);
 if(o.retreatChange!==undefined)parts.push((ru?'Отступление: ':'Retreat: ')+'+'+o.retreatChange);
 if(o.guardActive)parts.push(ru?'Защита активна':'Guard active');
 return parts.join(' · ');
}
function eventValue(event:DungeonEvent,ru:boolean){
 if(event.impact){const i=event.impact;return [i.hero?(ru?'Герой ':'Hero ')+(i.hero>0?'+':'')+i.hero:'',i.monster?(ru?'Монстр ':'Monster ')+(i.monster>0?'+':'')+i.monster:''].filter(Boolean).join(' · ')}

  if(event.encounter)return event.value?(event.key==='encounter_sanctuary_risk'?(ru?'Всего карт взято: ':'Total cards drawn: '):(ru?'Карт взято: ':'Cards drawn: '))+event.value:'';
  if(event.key==='win')return (ru?'Ур. ':'Lvl ')+event.value;
  if(event.key==='loot')return '+'+(event.value??2)+(ru?' карт':' cards');
  if(event.key==='trap'){const n=event.value??1;if(!n)return ru?'Без потерь':'No loss';const effect=event.effect??'level';return '−'+n+(effect==='hand'?(ru?' карт':' cards'):effect==='gear'?(ru?' снаряжение':' gear'):(ru?' ур.':' lvl'));}
  if(event.key==='retreat')return '+'+(event.value??1)+(ru?' карт':' cards');
  return event.value?(event.value>0?'+':'')+event.value:'';
}

function eventLabel(event:DungeonEvent,ru:boolean){return event.encounter?encounterLog(event.key,ru):logText[event.key]?.[ru?0:1]}

/** Door rewards resolve instantly on the server, so keep the public outcome visible briefly. */
function DoorResult({g,ru,playerName,viewer}:{viewer?:string}&SceneProps){
  const latest=g.events.at(-1);
  const result=latest&&(latest.key==='loot'||latest.key==='trap'||latest.encounter)&&(!viewer||latest.actor===viewer)?latest:undefined;
  const signature=result?JSON.stringify([g.round,result]):'';
  const [shown,setShown]=useState<DungeonEvent|undefined>(result);
  useEffect(()=>{
    if(!result)return;
    setShown(result);
    const timeout=setTimeout(()=>setShown(undefined),8000);
    return ()=>clearTimeout(timeout);
    // The signature remains stable across unrelated room revisions.
  },[signature]);
  // When the next action occurs, do not restart the result timer or show stale outcomes in a battle.
  useEffect(()=>{if(!signature&&shown){const timeout=setTimeout(()=>setShown(undefined),5000);return ()=>clearTimeout(timeout)}},[signature,shown]);
  if(!shown||g.phase!=='prepare')return null;
  const art=eventArt(shown);if(!art)return null;
  return <section className={'door-result '+shown.key} data-testid="dungeon-door-result" role="status">
    <DungeonIllustration kind={art} identity={eventIdentity(shown)}/>
    <div><span className="eyebrow">{playerName(shown.actor)} · {eventLabel(shown,ru)}</span>
      <h2>{ru?shown.name:shown.en}</h2><strong>{eventValue(shown,ru)||eventLabel(shown,ru)}</strong>
      {shown.ability&&<small>{describeAbility(shown.ability,ru)}</small>}
    </div>
  </section>;
}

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
  const traits={scout:['Не теряете уровень от ловушек.','Level traps do not lower your level.'],guardian:['Ловушки не ломают снаряжение.','Equipment traps cannot destroy your gear.'],merchant:['За найденный клад берёте ещё 1 карту (не суммируется с талисманом).','Draw 1 extra card when finding treasure (does not stack).'],packer:['Ловушки не отнимают карты из руки.','Hand traps cannot discard your cards.']};
  return card.trait?base+' '+traits[card.trait][ru?0:1]:base+(card.ability?' '+describeAbility(card.ability,ru)+'.':'');
 }
 const base=card.kind==='boost'?(ru?'В своём бою: сила +'+p+'.':'Your battle: power +'+p+'.'):card.kind==='hex'?(ru?'Усильте чужого монстра на '+p+'.':'Give another hero’s monster +'+p+' power.'):(ru?'Помогите другому герою: +'+p+'. Возьмите карту, если он победит.':'Give another hero +'+p+' power. Draw a card if they win.');
 return base+(card.effect?' '+describeAbility(card.effect,ru)+'.':'');
}

function canUse(card:Card,g:PublicDungeon){
  if(g.phase==='prepare')return card.kind==='gear';
  if(g.phase==='response')return card.kind==='hex'||card.kind==='aid';
  return g.phase==='resolve'&&card.kind==='boost'&&!g.combat?.usedBoostIds?.includes(card.id);
}

export function CardFace({card,ru,allowed,compact=false}:{card:Card;ru:boolean;allowed:boolean;compact?:boolean}){
  const title=ru?card.name:card.en;
  const slot=slots[card.slot??'armor'][ru?0:1];
  return <>
    <div className="loot-card-header">
      <span className="loot-card-type">{card.kind==='gear'?slot:names[card.kind][ru?0:1]}</span>
      <span className="loot-power">+{card.power}</span>
    </div>
    <div className="loot-art-window"><DungeonIllustration kind={artKeyForCard(card)} identity={{family:'hand',name:card.en}}/>{(card.effect||card.ability||card.trait)&&<span className="loot-effect-tag" title={describeAbility(card.effect??card.ability,ru)}>{abilityLabel(card.effect??card.ability,ru)??(ru?'Особая роль':'Special role')}</span>}</div>
    <div className="loot-card-title"><strong>{compact?title.replace('Подозрительный','Подозри\u00adтельный'):title}</strong></div>
    {compact?<small className="loot-hint">{card.trait?(ru?'Роль · ':'Role · '):''}{allowed?(ru?'Можно сыграть':'Playable'):card.kind==='gear'?(ru?'До двери':'Before door'):card.kind==='boost'?(ru?'Мой бой':'My fight'):(ru?'Чужой бой':'Rival’s fight')}</small>:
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
  const rewardAfter=card.effect==='tax'||card.effect==='plunder'?Math.max(1,g.combat.rawReward+(card.effect==='tax'?-1:1)):undefined;
  const consequence=rewardAfter!==undefined?(ru?'Добыча: ':'Loot: ')+g.combat.reward+' → '+rewardAfter:card.effect==='salvage'?(ru?'При отступлении: ':'On retreat: ')+g.combat.retreatDraw+' → '+(g.combat.retreatDraw+1):card.effect==='guard'?(g.combat.guarded?(ru?'Уже защищён':'Already guarded'):(ru?'Уровень защищён при поражении':'Level protected on defeat')):card.kind==='aid'?(ru?'При победе героя вы получите ':'If the hero wins, you get ')+(card.effect==='doubleAid'?2:1)+(ru?' карт':' cards'):undefined;
  return <div className="loot-dialog-status" data-testid="dungeon-forecast">
    <b>{ru?'После карты ':'After playing '}{hero} {ru?'против':'vs'} {monster}</b>{consequence&&<span>{consequence}</span>}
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

function GearInspector({g,ru,playerName,heroFor,initial,compact=false}:{initial:string;compact?:boolean}&SceneProps){
  const [open,setOpen]=useState(false),[selected,setSelected]=useState(initial);
  const dialog=useRef<HTMLDialogElement>(null);
  const hero=g.players.find(p=>p.id===selected)??g.players[0];
  useEffect(()=>{const d=dialog.current;if(open&&d&&!d.open)d.showModal()},[open]);
  const close=()=>{dialog.current?.close();setOpen(false)};
  return <><button type="button" className={'gear-inspect-button '+(compact?'compact':'')} data-testid={'dungeon-gear-inspect-'+initial} onClick={()=>{setSelected(initial);setOpen(true)}}>{compact?(ru?'Экипировка':'Gear'):(ru?'Экипировка героев':'Hero equipment')}</button>
    {open&&<dialog ref={dialog} className="loot-dialog gear-inspect-dialog" data-testid="dungeon-gear-inspector" aria-label={ru?'Экипировка героев':'Hero equipment'} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <div className="loot-dialog-body">
        <button type="button" className="loot-close" data-testid="dungeon-close-gear" aria-label={ru?'Закрыть':'Close'} onClick={close}>×</button>
        <h2>{ru?'Экипировка героев':'Hero equipment'}</h2>
        <label>{ru?'Герой':'Hero'} <select value={hero.id} data-testid="dungeon-gear-select" onChange={e=>setSelected(e.target.value)}>{g.players.map(p=><option key={p.id} value={p.id}>{playerName(p.id)}</option>)}</select></label>
        <div className="gear-inspect-hero"><Portrait player={heroFor(hero.id)}/><b>{playerName(hero.id)} · {ru?'Сила':'Power'} {hero.power}</b></div>
        {hero.gear.length?hero.gear.map(c=><article key={c.id} className="gear-inspect-item" data-testid="dungeon-public-gear"><DungeonIllustration kind={artKeyForCard(c)} identity={{family:'hand',name:c.en}}/><div><b>{ru?c.name:c.en}</b><small>{ru?'Базовая сила':'Base power'} +{c.power}{abilityBonus(hero,c)?' · '+(ru?'Активный бонус':'Active bonus')+' +'+abilityBonus(hero,c):''}</small><p>{explanation(c,ru)}</p></div></article>):<p>{ru?'У героя пока нет экипировки.':'This hero has no equipment yet.'}</p>}
      </div>
    </dialog>}
  </>;
}

// Only public state is passed to the shared screen. A combatant and the player
// answering the encounter need not be the same person.
function HeroList({g,ru,playerName,heroFor,state}:{state:DungeonProps['state']} & SceneProps){
  return <section className="dungeon-panel dungeon-roster">
    <h2>{ru?'Герои':'Heroes'} <small>{ru?'Цель — ур. ':'Goal · lvl '}{g.target}</small></h2>
    {g.catalog&&<p className="dungeon-deck-count" data-testid="dungeon-catalog">{g.catalog.total} {ru?'карт в наборе':'cards in set'} · {g.doorsCount} {ru?'дверей':'doors'} · {g.deckCount} {ru?'в колоде':'in deck'}</p>}
    {[...g.players].sort((a,b)=>b.level-a.level).map(p=>{
      const pp=state.players.find(x=>x.id===p.id);
      return <div key={p.id} className={'dungeon-player '+(p.id===g.currentPlayer?'active':'')}>
        {pp&&<PlayerToken p={pp}/>}
        <div><strong>{playerName(p.id)}</strong>
          <small>{ru?'Сила':'Power'} {p.power} · {ru?'Карт':'Cards'} {p.handCount}</small>
            <GearInspector g={g} ru={ru} playerName={playerName} heroFor={heroFor} initial={p.id} compact/>
          <div className="level-track" aria-hidden="true"><i style={{width:p.level/g.target*100+'%'}}/></div>
        </div>
        <b key={p.level}><small>{ru?'Ур.':'Lvl'}</small>{p.level}</b>
      </div>
    })}
  </section>
}

function Chronicle({g,ru,playerName,heroFor}:SceneProps){
  return <section className="dungeon-panel dungeon-log"><h2>{ru?'Хроника':'Chronicle'}</h2>
    <div>{g.events.slice().reverse().map((e,i)=>{
      const art=eventArt(e);
      return <div className="dungeon-log-entry" key={i}>
        {art?<DungeonIllustration kind={art} identity={eventIdentity(e)}/>:<span aria-hidden="true">{e.key==='pass'||e.key==='retreat'?'↷':<GameIcon id="loot-betrayal"/>}</span>}
        {e.actor&&<Portrait player={heroFor(e.actor)}/>}<p><strong>{playerName(e.actor)}</strong> {eventValue(e,ru)}
          <small>{eventLabel(e,ru)}{e.en?' · '+(ru?e.name:e.en):''}</small>{e.ability&&<small>{describeAbility(e.ability,ru)}</small>}{e.outcome&&<small>{outcomeText(e,ru)}</small>}
        </p>
      </div>
    })}</div>
    {!g.events.length&&<p>{ru?'Первый герой выбирает снаряжение.':'The first hero is choosing equipment.'}</p>}
  </section>
}

function Vault({hero,g,ru,playerName,heroFor}:{hero:Hero}&SceneProps){
  const last=g.events.at(-1),art=last&&eventArt(last);
  return <>
    {last&&!(last.key==='loot'||last.key==='trap'||last.encounter)&&<div className="vault-news" key={last.actor+':'+last.key+':'+last.en}>
      {art&&<DungeonIllustration kind={art} identity={eventIdentity(last)}/>}
      <span>{playerName(last.actor)} · {eventLabel(last,ru)} {eventValue(last,ru)}{last.ability&&' · '+describeAbility(last.ability,ru)}{last.outcome&&' · '+outcomeText(last,ru)}</span>
    </div>}
    <DoorResult g={g} ru={ru} playerName={playerName} heroFor={heroFor}/>
      {g.gearOffer&&<DungeonGearTrade g={g} ru={ru} playerName={playerName} available={false}/>}<div className="vault-banner">
      <Portrait player={heroFor(hero.id)}/>
      <div>
        <span className="eyebrow">{ru?'У двери':'At the door'}</span>
        <h2>{playerName(hero.id)}</h2>
        <strong>{ru?'Сила':'Power'} {hero.power} · {ru?'Уровень':'Level'} {hero.level}</strong>
      </div>
      <div className="vault-gear">
        {gearSlots.map(slot=>{
          const item=hero.gear.find(c=>c.slot===slot);
          const title=slots[slot][ru?0:1];
          return <span key={slot} title={item?(ru?item.name:item.en)+(item.ability?' · '+describeAbility(item.ability,ru):''):title}>
            {item?<><DungeonIllustration kind={artKeyForCard(item)} identity={{family:'hand',name:item.en}}/><b>+{item.power}</b></>:title}
          </span>
        })}
      </div>
    </div>
  </>
}

function Battle({g,playerName,ru,heroFor}:SceneProps){
  const {monster,heroPower,monsterPower,remaining,reward,gearBonus,monsterBonus}=g.combat!;
  const hero=g.players.find(p=>p.id===g.activePlayer)!;
  const last=g.events.at(-1);
  const art=last&&['gear','boost','hex','aid'].includes(last.key)?eventArt(last):undefined;
  const {winning:strong,needed}=battleOutlook(g.combat!);
  const label=ru?'Сила':'Power';
  return <>
    <div className="arena-label">{ru?'Сражение':'Battle'}</div>
    <div className="arena-stage">
      <div className="arena-combatant hero-piece">
        <Portrait player={heroFor(g.activePlayer)}/>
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
          <small>{ru?'Трофеи':'Loot'} {reward}{monsterPower>monster.power?' · '+(ru?'Бонус +':'Bonus +')+(monsterPower-monster.power):''}</small>
        </div>
        <div key={monsterPower} className="combat-power"><b data-testid="dungeon-monster-power">{monsterPower}</b><span>{label}</span></div>
      </div>
    </div>
    <div className="battle-summary">
      {g.combat!.guarded&&<small>{ru?'Уровень защищён при проигрыше':'Level protected on defeat'}</small>}{monster.ability&&<p className="monster-ability" data-testid="dungeon-monster-ability">{describeAbility(monster.ability,ru)}{monsterBonus?' · +'+monsterBonus:''}</p>}{gearBonus>0&&<small>{ru?'Бонус экипировки против этого монстра: ':'Gear matchup bonus: '}+{gearBonus}</small>}
      <div className="battle-meter" aria-hidden="true"><i style={{width:heroPower/(heroPower+monsterPower)*100+'%'}}/></div>
      {art&&last?<div className="arena-played" key={last.en+':'+heroPower+':'+monsterPower}>
        <DungeonIllustration kind={art} identity={eventIdentity(last)}/><span><b>{playerName(last.actor)}</b> · {ru?last.name:last.en}</span>
        <strong className={last.key==='hex'?'monster-gain':''}>{eventValue(last,ru)}</strong>{last.ability&&<small>{describeAbility(last.ability,ru)}{last.outcome&&' · '+outcomeText(last,ru)}</small>}
      </div>:<p>{strong?(ru?'Герой сильнее':'The hero leads'):heroPower===monsterPower?
        (ru?'При равной силе побеждает монстр':'The monster wins ties'):(ru?'Монстр сильнее':'The monster leads')}</p>}
      <small>{g.phase==='response'?(ru?'Ответов осталось · ':'Replies left · ')+remaining+' · ':''}
        {strong?(ru?'За победу +1 уровень и ':'Win a level and ')+reward+(ru?' карт':' cards'):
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
  const {g,ru,playerName,heroFor}=props;
  const hero=g.players.find(p=>p.id===g.activePlayer)!;
  return <div className="dungeon-main-grid">
    <section className={'dungeon-arena '+(g.combat?'in-combat':g.encounter?'in-encounter':'at-door')}>
      <div className="vault-flames" aria-hidden="true">{Array.from({length:14},(_,i)=>
        <i key={i} style={{'--spark':i,'--side':i%2===0?'10%':'90%'} as CSSProperties}/>)}</div>
      {g.combat?<Battle {...props}/>:g.encounter?<Encounter {...props}/>:<Vault {...props} hero={hero}/>}
      {state.paused&&<div className="vault-paused">{ru?'Пауза':'Paused'}</div>}
    </section>
    <aside className="dungeon-side">
      <HeroList g={g} ru={ru} playerName={playerName} heroFor={heroFor} state={state}/>
      <Chronicle {...props}/>
    </aside>
  </div>
}

function Hand({g,ru,me,send,turn,ready,playerName,paused,heroFor,tradeAvailable}:{me:Hero;send:DungeonProps['send'];turn:boolean;ready:boolean;paused:boolean;tradeAvailable:boolean}&SceneProps){
  const [selected,setSelected]=useState<string|null>(null);
  const inspected=g.hand.find(c=>c.id===selected);
  const actionable=ready&&!!inspected&&canUse(inspected,g);
  const {combat}=g;
  const playable=g.hand.filter(card=>canUse(card,g)).length;
  useEffect(()=>{if(selected&&(!inspected||(g.phase==='encounter'&&turn)))setSelected(null)},[selected,inspected,g.phase,turn]);
  const outlook=combat&&battleOutlook(combat);
  const winLevel=me.level+1;
  const reward=combat?.reward??combat?.monster.reward??0;
  const fighting=turn&&g.phase==='resolve'&&combat&&outlook;
  const last=g.events.at(-1);
  const mayFinish=g.players.find(hero=>hero.id===g.activePlayer)!.level+1>=g.target;
  const responseHint=!playable?(ru?'Нет помощи или подставы. Можно пропустить.':'No help or sabotage in hand. Pass to continue.'):
    mayFinish?(ru?'Если герой победит, он выиграет партию.':'Winning this battle would win the hero the game.'):
    g.hand.some(c=>c.kind==='aid')?(ru?'Помогите герою и получите карту, если он победит.':'Help the hero to draw a card if they win.'):
    (ru?'Подстава усилит монстра. Можно пропустить.':'Sabotage boosts the monster. You can also pass.');
  const waiting=last?.actor===me.id&&g.phase==='prepare'?
    last.encounter?eventLabel(last,ru)+' · '+(ru?last.name:last.en)+(last.value?' · '+eventValue(last,ru):'')+'. ':
    last.key==='trap'?eventLabel(last,ru)+' · '+eventValue(last,ru)+(last.ability?' · '+describeAbility(last.ability,ru):'')+'. ':last.key==='lose'?(ru?'Теперь ваш уровень ':'Your level is now ')+me.level+' · '+outcomeText(last,ru)+'. ':
    last.key==='win'||last.key==='loot'||last.key==='retreat'?logText[last.key][ru?0:1]+' · '+eventValue(last,ru)+(last.outcome?' · '+outcomeText(last,ru):'')+'. ':'':'';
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
      <div className="hero-owner"><Portrait player={heroFor(me.id)}/><div><small>{ru?'Вы':'You'}</small><strong>{playerName(me.id)}</strong></div></div>
      <div><small>{ru?'Уровень':'Level'}</small><strong>{me.level}/{g.target}</strong></div>
      <div><small>{ru?'Сила':'Power'}</small><strong>{me.power}</strong></div>
    </section>
    {combat&&<div className="phone-combat-context"><section className="phone-battle">
      <Portrait player={heroFor(g.activePlayer)}/><div><h2>{playerName(g.activePlayer)}</h2><b>{combat.heroPower}</b></div>
      <span>VS</span>
      <div><h2>{ru?combat.monster.name:combat.monster.en}</h2><b>{combat.monsterPower}</b></div>
      <DungeonArt monster={combat.monster}/>
    </section>
    {combat.guarded&&<p className="phone-monster-ability">{ru?'Уровень защищён при проигрыше':'Level protected on defeat'}</p>}{combat.monster.ability&&<p className="phone-monster-ability" data-testid="dungeon-monster-ability">{describeAbility(combat.monster.ability,ru)}{combat.monsterBonus?' · +'+combat.monsterBonus:''}{combat.gearBonus?' · '+(ru?'Снаряжение +':'Gear +')+combat.gearBonus:''}</p>}</div>}
    {g.encounter&&turn?<Encounter g={g} ru={ru} playerName={playerName} heroFor={heroFor} turn={turn} ready={ready} send={send}/>:<section className="dungeon-hand">
      <DoorResult g={g} ru={ru} playerName={playerName} heroFor={heroFor} viewer={me.id}/>
      {g.phase==='prepare'&&<DungeonGearTrade g={g} me={me} ru={ru} playerName={playerName} available={tradeAvailable} send={send}/>}
      <GearInspector g={g} ru={ru} playerName={playerName} heroFor={heroFor} initial={me.id}/>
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
        {me.gear.map(c=><span key={c.id} data-equipped-card-id={c.id}><DungeonIllustration kind={artKeyForCard(c)} identity={{family:'hand',name:c.en}}/>{ru?c.name:c.en} <b>+{c.power+abilityBonus(me,c)}</b>{c.ability&&<small>{describeAbility(c.ability,ru)}</small>}</span>)}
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
            (ru?'Поражение · ур. ':'Loss · lvl ')+Math.max(1,me.level-(combat?.lossLevel??1))+(combat?.lossHand?(ru?' · −1 карта':' · −1 card'):'')+(combat?.lossGear?(ru?' · −предмет':' · −gear'):'')}</small>
        </button>
        <button className="secondary big" disabled={!ready} data-testid="dungeon-retreat" onClick={()=>send({type:'DUNGEON_RETREAT'})}>
          {ru?'Отступить':'Retreat'}<small>{(ru?'Ур. ':'Lvl ')+me.level+' · +'+(combat?.retreatDraw??1)+(ru?' карт':' cards')}</small>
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
  state={...state,players:resolveDungeonHeroes(state.players)};
  const heroFor=(id?:string)=>state.players.find(p=>p.id===id);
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
        <div className="vault-turn-name"><Portrait player={heroFor(g.currentPlayer)}/><strong data-testid="current-player">{playerName(g.currentPlayer)}</strong></div>
      </div>
      <Countdown deadline={state.deadline} paused={state.paused}/>
      <div className="dungeon-heading-actions">
        {host&&!finished&&<><button className="secondary" onClick={()=>send({type:state.paused?'RESUME':'PAUSE'})}>{state.paused?t.resume:t.pause}</button>
          <button className="text-button" data-testid="room-reset" onClick={reset}>{t.reset}</button></>}
        <button className="text-button loot-exit" aria-label={t.leave} title={t.leave} onClick={exit}>×</button>
      </div>
    </header>
    {finished?<section className="dungeon-victory">
      <DungeonIllustration kind="victory"/><Portrait player={heroFor(g.winner??undefined)} className="victor-portrait"/>
      <span className="eyebrow">{ru?'Победитель':'Winner'}</span>
      <h2>{playerName(g.winner??undefined)}</h2>
      <HeroList g={g} ru={ru} playerName={playerName} heroFor={heroFor} state={state}/>
      {host?<button className="primary big" data-testid="room-reset" onClick={reset}>{t.newGame}</button>:
        <button className="secondary big" onClick={exit}>{t.leave}</button>}
    </section>:host?<Stage state={state} g={g} ru={ru} playerName={playerName} heroFor={heroFor}/>:
      me&&<Hand g={g} ru={ru} me={me} turn={turn} paused={state.paused}
        ready={turn&&available&&!state.paused} tradeAvailable={available&&!state.paused} send={send} playerName={playerName} heroFor={heroFor}/>}
  </main>
}

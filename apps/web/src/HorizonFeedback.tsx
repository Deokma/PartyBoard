import type {PublicHorizon} from '../../../packages/games/seven-horizons/src/index';
import {guardWins, lastMove, neighbors, previewBuild, scienceCounts, signed, type CitySeat} from './horizonProgress';
import {Seal} from './horizon-symbols';

type Card = NonNullable<PublicHorizon['private']>['hand'][number];
type Lang = 'ru'|'en';
type Props = {g:PublicHorizon; seat:CitySeat; lang:Lang};
const glossary = {
  ru:{stars:'Астрономия', healing:'Медицина', craft:'Механика', wood:'Дерево', stone:'Камень', metal:'Металл'},
  en:{stars:'Astronomy', healing:'Medicine', craft:'Mechanics', wood:'Wood', stone:'Stone', metal:'Metal'}
};

export function BuildEffect({card,seat,g,lang}:Props & {card:Card}) {
  const ru=lang==='ru',names=glossary[lang];
  const gain=previewBuild(seat,card);
  const winPoints=g.era*2;
  const otherStrengths=neighbors(g.players,seat).map(p=>p.strength).join(' / ');
  const wins=guardWins(g.players,seat,card.guard);
  const effect=()=>{
    if(card.yield){
      const resource=names[card.yield];
      if(seat.production[card.yield])return ru
        ? resource+' уже есть. Вторая такая мастерская не даст новой скидки на эти карты.'
        : resource+' is already supplied. A second copy will not reduce these costs further.';
      return ru ? resource+' останется у вас. Все будущие стройки с этим ресурсом дешевле на 1 монету.'
                : resource+' stays in your city. Every future build requiring it costs 1 coin less.';
    }
    if(card.science){
      const count=scienceCounts(seat.built)[card.science];
      return ru
        ? names[card.science]+' '+count+' → '+(count+1)+'. Наука +'+gain.knowledge+', сама карта +'+card.points+'.'
        : names[card.science]+' '+count+' → '+(count+1)+'. Science +'+gain.knowledge+', card +'+card.points+'.';
    }
    if(card.guard)return ru
      ? 'Охрана '+seat.strength+' → '+(seat.strength+card.guard)+'. '+(g.players.length===2?'У соперника ':'У соседей ')+otherStrengths+'. Если силы сохранятся, в конце эпохи +'+(wins*winPoints)+' очк.'
      : 'Guard '+seat.strength+' → '+(seat.strength+card.guard)+'. Neighbors '+otherStrengths+'. If unchanged, +'+(wins*winPoints)+' pts at era end.';
    if(card.coins)return ru
      ? 'Сначала оплатите постройку. Она вернёт '+card.coins+' мон. и даст '+card.points+' очк.'
      : 'Pay first. The building then gives '+card.coins+' coins and '+card.points+' pt.';
    return ru ? 'Культура сразу даёт '+card.points+' очк. за постройку.' : 'Culture scores '+card.points+' points immediately.';
  };
  return <div className="horizon-impact" aria-live="polite" data-testid="horizon-build-preview">
    <p>{effect()} {gain.diversity>0&&(ru?'Все 5 типов +3.':'All 5 types +3.')}</p>
    {card.canBuild ? <div className="impact-totals">
      <b><Seal icon="coin"/>{seat.coins} → {gain.coins}</b>
      <b><Seal icon="point"/>{ru?'Сейчас ':'Now '}{signed(gain.points)} {ru?'очк.':'pts'}</b>
      {gain.treasury!==0&&<span>{ru?'в т. ч. казна ':'incl. treasury '}{signed(gain.treasury)}</span>}
    </div> : <strong>{ru?'Не хватает ':'Short by '}{card.buildCost-seat.coins}{ru?' мон. Можно продать карту.':' coins. You can sell this card.'}</strong>}
  </div>;
}

export function RecentMove({seat,g,lang}:Props) {
  const move=lastMove(g,seat);
  if(!move)return null;
  const {event,points,coins,guard,knowledge,diversity,treasury}=move;
  const ru=lang==='ru',card=event.card;
  const sold=event.mode==='salvage';
  const effects = [
    sold?(ru?'Эффект карты не применяется':'Card effect skipped'):null,
    !sold&&card.yield?(glossary[lang][card.yield]+' +1'):null,
    !sold&&card.guard?(ru?'Охрана +':'Guard +')+card.guard:null,
    !sold&&card.points?(ru?'Постройка +':'Building +')+card.points:null,
    knowledge?(ru?'Наука +':'Science +')+knowledge:null,
    treasury?(ru?'Казна ':'Treasury ')+signed(treasury):null,
    diversity?(ru?'Все типы +3':'All types +3'):null,
    event.round===g.rounds?(ru?'За охрану +':'Guard scored +')+guard:null
  ].filter(Boolean);
  return <details className="horizon-last" key={card.id} data-testid="horizon-last-move">
    <summary>
      <span>{sold?(ru?'Продано':'Sold'):(ru?'Построено':'Built')} · {ru?card.name:card.en}</span>
      <b><Seal icon="coin"/>{signed(coins)}</b><b><Seal icon="point"/>{signed(points)}</b>
    </summary>
    <p>{effects.join(' · ')}</p>
  </details>;
}

export function CityKnowledge({seat,g,lang}:Props) {
  const ru=lang==='ru',counts=scienceCounts(seat.built);
  const sets=Math.min(counts.craft,counts.healing,counts.stars);
  const types=new Set(seat.built.map(c=>c.kind)).size;
  return <section className="horizon-research">
    <h3>{ru?'Наука':'Science'} · {seat.score.knowledge}</h3>
    <div>{(['healing','stars','craft'] as const).map(d=><span key={d}>
      <Seal icon={d}/>{glossary[lang][d]} <b>{counts[d]}² = {counts[d]**2}</b>
    </span>)}</div>
    <p>{ru?'Наборы из трёх разных знаков':'Sets of all three symbols'} · {sets} × 3 = {sets*3}</p>
    <p>{ru?'Типы построек':'Building types'} · {types}/5 {ru?'(все пять дают +3)':'(all five give +3)'}</p>
    <p>{ru?'Казна':'Treasury'} · {seat.coins} {ru?'мон. дают':'coins give'} {seat.score.treasury} {ru?'очк.':'pts'}</p>
    <p>{ru?'Ваша охрана':'Your guard'} · {seat.strength}. {ru?'Соседи':'Neighbors'} · {neighbors(g.players,seat).map(n=>n.strength).join(' / ')}.</p>
    <p>{g.phase==='finished' ? (ru?'За три эпохи набрано очков охраны':'Guard points over all eras')+' · '+seat.score.expedition :
      ru?'В конце эпохи +'+g.era*2+' очк. за каждого соседа, которого вы превосходите. Ничья даёт 0.':
        'At era end score '+g.era*2+' per neighbor you beat. Ties give 0.'}</p>
  </section>;
}

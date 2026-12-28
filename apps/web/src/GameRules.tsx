import {useEffect,useRef,useState} from 'react';
import type {Copy} from './i18n';
import {copy} from './i18n';
import {GameIcon} from './GameIcon';
import {gameById,gamePath,themeFor,type GameId} from './catalog';
import './rules.css';
type Pair=readonly [string,string];
type Guide={id:GameId;goal:Pair;steps:readonly Pair[];example:Pair;tip:Pair};
export const GUIDES:readonly Guide[]=[
 {id:'tile-kingdom',
 goal:['Наберите больше очков, строя общее королевство.','Score the most points by building a shared kingdom.'],
 steps:[['Выберите место и поверните плитку: дорога должна продолжаться дорогой, город — городом, поле — полем. Подтвердите размещение.','Choose a position and rotate the tile: roads must meet roads, cities meet cities, fields meet fields. Confirm placement.'],['При желании поставьте одну фигурку только на свободный связанный объект. Можно пропустить; ход завершится автоматически.','Optionally place one meeple on an unoccupied connected feature. You may skip; your turn ends automatically.'],['Законченные дороги, города и монастыри приносят очки и возвращают фигурки. Незавершённые объекты и поля оцениваются в конце (в упрощённом режиме поля исключены).','Completed roads, cities and monasteries score and return meeples. Unfinished features and fields score at the end (simplified mode excludes fields).']],
 example:['Дорога из трёх плиток, замкнутая с двух концов, приносит 3 очка. Если у двоих одинаковое большинство, каждый получит всю сумму.','A three-tile road completed at both ends awards 3 points. If two players tie for the majority, both receive the full award.'],
 tip:['Следите за свободными фигурками. После игры нажмите «Разбор партии» и выберите награду, чтобы увидеть её участок поля и расчёт.','Keep track of available meeples. At the end, review the match and select an award to see its exact feature and calculation.']},
 {id:'loot-betrayal',
 goal:['Первым достигните 4-го уровня в быстрой или 8-го в полной партии.','Be first to reach level 4 in a quick match or 8 in a full match.'],
 steps:[['Перед открытием двери экипируйте оружие и доспех (по одному каждого вида). Сила героя = уровень + экипировка.','Equip a weapon and armor before opening the door (one of each). Hero strength = level + equipment.'],['Откройте дверь. Сокровище даёт карты, ловушка снижает уровень, монстр начинает бой. Другие игроки по очереди помогают, мешают или пропускают.','Open the door. Treasure grants cards, traps reduce level, monsters start combat. Other players can help, sabotage or pass in turn.'],['Герой может применить усиления и сразиться либо отступить. Победа требует силы строго больше силы монстра; даёт уровень и добычу. Отступление даёт карту.','The hero can use boosts, then fight or retreat. To win, hero strength must be strictly greater than monster strength; victory gives a level and loot. Retreat grants a card.']],
 example:['Сила 5 против монстра 5 означает поражение. Сыграйте усиление +3, чтобы победить со счётом 8:5, если противники не помешали.','Strength 5 versus monster strength 5 loses. Use a +3 boost to win 8:5 if opponents do not interfere.'],
 tip:['Нажмите карту для просмотра эффекта. Помощник успешного героя получает дополнительную карту.','Tap a card to inspect its effect. A helper of a victorious hero earns an extra card.']},
 {id:'crown-conspiracy',
 goal:['Постройте самый ценный город: 4 квартала в быстрой или 6 в полной партии запускают финал раунда.','Build the most valuable city: 4 districts in a quick or 6 in a full match trigger the end of the round.'],
 steps:[['В начале раунда тайно выберите роль. Роль определяет порядок и способность. На общем экране её увидят лишь во время вашего хода.','At the start of a round, secretly choose a role. It determines initiative and ability, revealed on the shared screen only on your turn.'],['Получите 2 монеты или 2 чертежа. Используйте способность роли (например, скидка Мастера).','Take 2 coins or 2 blueprints. Use your role ability, such as the Wright’s discount.'],['Постройте доступный квартал, заплатив монеты, либо закончите ход. Одинаковые шаблоны кварталов строить повторно нельзя.','Build an affordable district by paying coins, or end your turn. Duplicate district templates are not allowed.']],
 example:['Кварталы на 9 очков + 3 за все четыре цвета + 2 за первый завершённый город = 14. При равенстве решают монеты.','9 district points + 3 for all four colors + 2 for the first completed city = 14. Coins break ties.'],
 tip:['Не все роли успеют появиться в раунде. Читайте способность выбранной роли на телефоне; остальные её не видят.','Not every role is used each round. Read your chosen ability on your phone; rivals cannot see it.']},
 {id:'island-traders',
 goal:['Наберите 7 очков в быстрой или 10 в полной партии, развивая остров.','Reach 7 points in a quick match or 10 in a full match by settling the island.'],
 steps:[['Поставьте два стартовых поселения и дороги в порядке, который покажет игра. Поселения нельзя ставить рядом на соседних углах.','Place two starting outposts and roads in the indicated order. Outposts cannot occupy adjacent corners.'],['Бросьте кости: все поселения у совпавшего числа получают ресурс, города — два. При 7 передвиньте шторм, блокирующий одну клетку.','Roll dice: every outpost next to matching numbers earns a resource; towns earn two. On 7, move the storm to block one hex.'],['Стройте, обменивайтесь с банком или предложите сделку игрокам. Дорога стоит дерево + глина; поселение — дерево, глина, зерно, шерсть; город — 2 руды + 2 зерна.','Build, trade with the bank or make an offer to players. Road costs wood + clay; outpost costs wood, clay, grain, wool; town costs 2 ore + 2 grain.']],
 example:['Поселение = 1 очко, город = 2. Уникальная крупнейшая связная сеть из 5 и более дорог даёт ещё 2 очка.','An outpost is worth 1 point, a town 2. The uniquely largest connected network of at least 5 roads grants 2 bonus points.'],
 tip:['В банке 4:1, с прибрежным поселением 3:1, с прибрежным городом 2:1. Запасы соперников скрыты, но размер руки виден.','Bank trades are 4:1, with a coastal outpost 3:1, with a coastal town 2:1. Rivals’ exact resources are hidden, but hand size is public.']},
 {id:'seven-horizons',
 goal:['Развивайте свою цивилизацию за три эпохи и наберите больше итоговых очков.','Develop your civilization across three eras and earn the most final points.'],
 steps:[['Все одновременно выбирают одну карту на телефоне. Постройте её за указанную цену или обменяйте на 3 монеты.','Everyone picks one card on their phone at the same time. Build it at the shown cost or recycle it for 3 coins.'],['После подтверждения всеми выбор раскрывается. Оставшиеся карты переходят соседу; направление передачи меняется во второй эпохе.','Once everyone confirms, choices reveal. Remaining cards pass to a neighbor; the direction changes in era two.'],['Мастерские снижают стоимость строительства, торговля даёт монеты, культура и наука — очки, охрана — силу для сравнений с соседями в конце эпох.','Workshops reduce construction costs, commerce gives coins, culture and science score points, and guard strength is compared with neighbors at era end.']],
 example:['Две карты одной дисциплины дают 4 очка науки (2²). По одной карте всех трёх дисциплин — 6 очков (1+1+1+3). Каждые 3 монеты в казне дают 1 очко.','Two cards of one discipline earn 4 science points (2²). One of each of the three disciplines earns 6 (1+1+1+3). Every 3 coins grant 1 point.'],
 tip:['Число на карточке — уже итоговая стоимость с учётом вашего производства. Выбор нельзя менять после подтверждения.','The card’s coin number is the final cost after your production. A confirmed choice cannot be changed.']}
];
const indexFor=(id?:string)=>Math.max(0,GUIDES.findIndex(g=>g.id===id));
const pick=(pair:Pair,ru:boolean)=>pair[ru?0:1];
export function RulesContent({t,gameId,compact=false}:{t:Copy;gameId?:string;compact?:boolean}){
  const ru=t===copy.ru, g=GUIDES[indexFor(gameId)];
  return <div className={compact?'rules-content compact':'rules-content'} data-testid={'rules-'+g.id}>
    {!compact&&<div className="rules-goal">
      <GameIcon id={g.id}/>
      <div><small>{ru?'Цель игры':'Game objective'}</small><strong>{pick(g.goal,ru)}</strong></div>
    </div>}
    <h3>{ru?'Как проходит ход':'How to play a turn'}</h3>
    <ol>{g.steps.map((s,i)=><li key={i}><span aria-hidden="true">{i+1}</span><p>{pick(s,ru)}</p></li>)}</ol>
    <div className="rules-example"><b>{ru?'Пример':'Example'}</b><p>{pick(g.example,ru)}</p></div>
    <p className="rules-tip">{pick(g.tip,ru)}</p>
  </div>;
}

export function RulesDialog({t,gameId,active}:{t:Copy;gameId?:string;active:boolean}){
  const ru=t===copy.ru;
  const ref=useRef<HTMLDialogElement>(null), body=useRef<HTMLDivElement>(null);
  const [index,setIndex]=useState(indexFor(gameId));
  const game=gameById(GUIDES[index].id);
  useEffect(()=>{setIndex(indexFor(gameId))},[gameId]);
  const choose=(i:number)=>{
    setIndex(i);
    if(body.current)body.current.scrollTop=0;
  };
  const open=()=>{choose(indexFor(gameId));ref.current?.showModal()};
  const close=()=>ref.current?.close();
  return <>
    <button type="button" className="icon-btn rules-trigger" aria-label={t.showRules} title={t.showRules} data-testid="open-rules" onClick={open}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/>
      </svg>
    </button>
    <dialog ref={ref} className="rules-dialog" style={themeFor(game)} aria-labelledby="rules-dialog-title" data-testid="rules-dialog" onClick={e=>{
      if(e.target!==e.currentTarget)return;
      const b=e.currentTarget.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close();
    }}>
      <header>
        <div><span>{t.showRules}</span><h2 id="rules-dialog-title" aria-live="polite">{game.name}</h2></div>
        <button type="button" className="rules-close" onClick={close} aria-label={ru?'Закрыть':'Close'} data-testid="close-rules">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 4l12 12M4 16 16 4"/>
          </svg>
        </button>
      </header>
      <nav className="rules-tabs" aria-label={ru?'Выбор игры':'Choose game'}>
        {GUIDES.map((g,i)=>{
          const item=gameById(g.id);
          return <button key={g.id} type="button" style={themeFor(item)} data-testid={'rules-tab-'+g.id}
            aria-label={item.name} title={item.name} aria-pressed={index===i} onClick={()=>choose(i)}>
            <span className="rule-thumb"/><b>{item.name}</b>
          </button>;
        })}
      </nav>
      <div className="rules-body" ref={body} tabIndex={0} role="region" aria-label={game.name}>
        {active&&<p className="rules-timing">{ru?'Пока вы читаете, партия продолжается.':'The game continues while this guide is open.'}</p>}
        <RulesContent t={t} gameId={game.id}/>
      </div>
      <footer><button type="button" data-testid="rules-understood" onClick={close}>{ru?'Понятно':'Got it'}</button></footer>
    </dialog>
  </>;
}

export function HomeGuides({t,go}:{t:Copy;go:(path:string)=>void}){
  const ru=t===copy.ru;
  return <div className="home-guide-grid">{GUIDES.map(g=>{
    const game=gameById(g.id);
    return <details className="home-guide-card" style={themeFor(game)} key={g.id} data-testid={'guide-'+g.id}>
      <summary>
        <span className="rule-thumb"/>
        <span><b>{game.name}</b><small>{pick(g.goal,ru)}</small></span>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m3 6 6 6 6-6"/></svg>
      </summary>
      <RulesContent t={t} gameId={g.id} compact/>
      <button onClick={()=>go(gamePath(game))}>{ru?'Играть':'Play'} →</button>
    </details>;
  })}</div>;
}

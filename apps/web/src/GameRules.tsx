import {Practice} from './learn/Practice';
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
 goal:['Побеждайте монстров. Кто первым достигнет уровня 4 в быстрой партии или 8 в полной, тот выиграет.','Defeat monsters. The first hero to reach level 4 in a quick game or 8 in a full game wins.'],
 steps:[
   ['Портрет можно изменить только в лобби до старта. В начале каждого нового хода добирается 1 карта. До двери выберите снаряжение и роль с телефона: оружие, броня, голова, обувь, талисман и роль. Сила складывается, предмет той же ячейки заменит старый.','Portraits can only be changed in the lobby before the game starts. At the start of each new turn, draw one card. Before the door, equip gear and a role on your phone: weapon, armor, head, footwear, charm and role. Power adds up; only one item fits each slot.'],
   ['Откройте дверь. Ищите клады (1–3 карты), выбирайте исход событий; ловушки могут отнять уровень, предмет или карты. Если вышел монстр, остальные по очереди усиливают героя, усиливают монстра или пропускают.','Open the door. Find treasures (1–3 cards), make event choices; traps can cost a level, a piece of gear or cards. If a monster appears, each rival can strengthen the hero or monster, or pass.'],
   ['После ответов сыграйте усиления (каждое не более раза за бой), если нужны. При равенстве побеждает монстр. Особенности карт меняют силу, добычу или последствия проигрыша. Отступление сохраняет уровень; актуальную награду смотрите на кнопке.','After replies, use boosts once per card per fight. The monster wins ties. Abilities change strength, rewards or defeat consequences. Retreat keeps your level; its current reward is shown on the button.'],
 ],
 example:['Вы на уровне 2, копьё даёт ещё 3. Против силы 5 вы пока проигрываете. Сыграйте эликсир +3 и нажмите «Сражаться». При счёте 8 против 5 вы получаете уровень 3 и добычу.','At level 2, a spear adds 3. Against a monster with 5 power you lose the tie. Play a +3 elixir and tap Fight. At 8 to 5 you reach level 3 and take the loot.'],
 tip:['Карту награды получают только помощники победившего героя. Обычный добор в начале хода — не награда за помощь. Сначала проверьте, не принесёт ли ему этот бой победу в партии.','Only the winning hero’s helpers receive a help reward. The normal start-of-turn draw is not a help reward. Check whether that victory would also win them the game.']},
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
 goal:['Наберите больше всех очков за три эпохи. У каждого 9 решений в быстрой партии или 12 в полной.','Score the most points over three eras. Make 9 choices in a quick game or 12 in a full game.'],
 steps:[
   ['На телефоне выберите карту. Постройте её за указанную цену, чтобы получить эффект. Или продайте за 3 монеты. Проданная карта уйдёт в сброс, а её эффект не сработает.','Choose a card on your phone. Build it for the price shown to gain its effect. Or sell it for 3 coins. A sold card is discarded without its effect.'],
   ['Все выбирают тайно. Когда все подтвердили ход, карты открываются вместе. Тогда применяются эффекты, меняются монеты и очки. Изменить решение после подтверждения нельзя.','Choose in secret. Once everyone locks in, the cards are revealed together. Effects, coins and points apply now. No one can change their choice in response.'],
   ['Остальные карты достанутся соседу. В первой и третьей эпохах карты уходят влево, во второй — вправо. В конце эпохи последняя карта уходит в сброс, охрана приносит очки, а вы получаете новую руку, если игра продолжается.','The other cards pass to a neighbor. Hands move left in eras I and III and right in II. At era end the last card is discarded, guards score and the next era starts with fresh hands.'],
 ],
 example:['Театр стоит 1 монету и требует дерево и камень. Без мастерских вы заплатите 3. Если уже построили рощу и печь, платите только 1. Дерево и камень останутся для следующих строек.','A theater costs 1 coin and needs wood and stone. With neither, pay 3. With a grove and a kiln, pay only 1. Both materials are available for later builds too.'],
 tip:['Перед передачей посмотрите на города соседей. Иногда лучше продать карту, которая дала бы сопернику много очков, и накопить на свою следующую постройку.','Check neighboring cities before passing. Selling a card can keep a big scoring opportunity away from a rival and help fund your next building.']},
];
const extraRules: Partial<Record<GameId, readonly {title: Pair; text: Pair}[]>> = {
  'loot-betrayal': [
    {title:['Что я получу или потеряю?', 'What can I win or lose?'], text:[
      'Победа даёт герою один уровень и столько карт, сколько трофеев указано у монстра. Поражение снимает уровень, ниже первого опуститься нельзя. Разные ловушки отнимают уровень, снаряжение или карты; роли могут защитить. При отступлении трофеев нет, герой берёт одну карту.',
      'Victory gives one level and the currently shown loot. Defeat may cost a level, cards or equipment; retreat keeps your level. Special card text explains conditional bonuses, protection and changes to victory loot or retreat draws. The battle controls show the current outcomes.']},
    {title:['Почему карта недоступна?', 'Why is a card unavailable?'], text:[
      'До двери герой надевает снаряжение. В чужом бою можно один раз помочь герою или усилить монстра подставой. После этого герой играет усиления. Карты боя действуют только в этом бою. Осмотрите карту перед розыгрышем: особенность может менять силу, добычу или последствия проигрыша. Повторно то же усиление за бой не используется.',
      'The hero equips gear before opening the door. In a rival’s battle, you can help the hero or boost the monster once. The hero plays boosts after the replies. Combat cards only last for that battle. Gear stays equipped.']},
    {title:['Когда приходят новые карты?', 'When do I draw?'], text:[
      'На старте у каждого три карты. Перед следующим ходом берёте ещё одну. Если в руке уже семь карт, самая старая уйдёт в сброс. За каждую успешную помощь вы получаете одну карту.',
      'Start with three cards. Draw another before your next turn. If you already have seven, discard the oldest. Each successful assist earns you one card.']},
  ],
  'seven-horizons': [
    {title:['Зачем дерево, камень и металл?', 'What are materials for?'], text:[
      'За каждую недостающую единицу ресурса платите одну лишнюю монету. Мастерская навсегда покрывает одну такую единицу на каждой стройке. Цена на карте уже учитывает ваши ресурсы.',
      'Pay one extra coin per missing material. Each workshop permanently covers one matching requirement on every build. The price shown already includes your materials.']},
    {title:['Лист, звезда и шестерёнка', 'Leaf, star and gear'], text:[
      'Лист — медицина, звезда — астрономия, шестерёнка — механика. 1, 2 или 3 одинаковых знака дают 1, 4 или 9 очков науки. Считайте квадрат количества каждого знака. За каждый полный набор из трёх разных добавьте ещё 3. Очки на самой карте идут отдельно.',
      'Leaf means medicine, star means astronomy and gear means mechanics. Square the count of each symbol. One, two or three alike give 1, 4 or 9 science points. Add 3 more per complete set of all three. Printed points count separately.']},
    {title:['С кем сравнивают охрану?', 'Who does my guard face?'], text:[
      'В конце эпохи сравните силу с каждым соседом по отдельности. За каждого, кого превосходите, получите 2 очка в I эпохе, 4 во II и 6 в III. Ничья и отставание дают 0. Вдвоём сравнение одно. Охрана сохраняется между эпохами.',
      'At era end compare your strength with each neighbor. Earn 2 points per win in era I, 4 in II and 6 in III. Ties and losses give 0. With two players there is only one comparison. Guard carries over.']},
    {title:['Как складывается итог?', 'How is the total calculated?'], text:[
      'Сложите очки с построек, науки и охраны. Каждые 3 оставшиеся монеты дают 1 очко казны. Соберите все пять типов построек для бонуса в 3 очка. При равном счёте выигрывает тот, у кого больше монет. Если и они равны, победа общая.',
      'Add printed points, science and guard victories. Each 3 unspent coins give 1 treasury point. Build all five categories for 3 extra points. More coins break a tie. If those are equal too, share the victory.']},
  ],
};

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
    {extraRules[g.id]?.map(({title,text})=><details key={title[1]} className="rules-question">
      <summary>{pick(title,ru)}</summary><p>{pick(text,ru)}</p>
    </details>)}
    {g.id==='tile-kingdom'&&<section className="tk-dlc-guide"><h3>{ru?'Дополнения (по желанию)':'Optional expansions'}</h3>
      <article><h4>♜ {ru?'Трактиры и соборы':'Inns & Cathedrals'}</h4>
        <div className="tk-guide-equations"><span>↝ 3 × 2 = <b>6</b></span><span>▥ 4 × 3 = <b>12</b></span><span>♟ = ●●</span></div>
        <p>{ru?'Завершённые дороги с трактиром стоят два очка за плитку, города с собором — три за плитку и герб. Если не успеете завершить объект, он принесёт ноль. Большая фигурка считается за две при определении большинства.':'An inn road scores twice per tile and a cathedral city scores three per tile and shield. Unfinished bonus features score zero. A large meeple counts as two for the majority.'}</p>
      </article>
      <article><h4>⚒ {ru?'Купцы и строители':'Traders & Builders'}</h4>
        <div className="tk-guide-equations"><span>🍷 🌾 🧵 <b>+10</b></span><span>⚒ 1 → 2</span><span>🐷 3 → 4</span></div>
        <p>{ru?'Закрывайте города с товарами, даже чужие. В финале каждый лидер по вину, зерну или ткани получает 10 очков за этот товар. Строитель на вашем городе или дороге даёт второй ход при дальнейшем расширении, а свинка на вашем поле приносит дополнительное очко за каждый соседний завершённый город при большинстве.':'Close cities with goods, even rivals’ cities. Each leader in wine, grain or cloth earns 10 points at the end. Your builder gives one bonus turn when you later extend its city or road. Your pig adds one point per completed neighboring city if you win the field majority.'}</p>
      </article>
    </section>}
    <p className="rules-tip">{pick(g.tip,ru)}</p>
  </div>;
}

export function RulesDialog({t,gameId,active}:{t:Copy;gameId?:string;active:boolean}){
  const ru=t===copy.ru;
  const ref=useRef<HTMLDialogElement>(null), body=useRef<HTMLDivElement>(null);
  const [index,setIndex]=useState(indexFor(gameId));
  const game=gameById(GUIDES[index].id);
  useEffect(()=>{setIndex(indexFor(gameId))},[gameId]);
  // A match can begin on the host while a phone is reading the lobby guide.
  useEffect(()=>{if(active)ref.current?.close()},[active]);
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
        {!active&&<Practice key={game.id} id={game.id} ru={ru}/>}<RulesContent t={t} gameId={game.id}/>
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
      <Practice id={g.id} ru={ru}/><RulesContent t={t} gameId={g.id} compact/>
      <button onClick={()=>go(gamePath(game))}>{ru?'Играть':'Play'} →</button>
    </details>;
  })}</div>;
}

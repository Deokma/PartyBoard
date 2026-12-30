import {useEffect,useRef,useState} from 'react';
import {gameById,themeFor,type GameId} from '../catalog';
import {GameIcon} from '../GameIcon';
import {TileExample,IslandExample} from './MapExamples';
import {LootExample,CrownExample,HorizonExample} from './CardExamples';
import {scenarios} from './scenarios';
import './lesson.css';

const examples = {
  'tile-kingdom':TileExample, 'island-traders':IslandExample,
  'loot-betrayal':LootExample, 'crown-conspiracy':CrownExample, 'seven-horizons':HorizonExample
} satisfies Record<GameId, typeof TileExample>;

const goals = {
  'tile-kingdom':['Получайте очки за дороги, города и монастыри. В конце побеждает игрок с наибольшим счётом.',
    'Score roads, cities and abbeys. The highest final score wins.'],
  'island-traders':['Развивайте поселения. Победа за 7 очков в быстрой партии или 10 в полной.',
    'Grow your settlements. Reach 7 points in a quick match or 10 in a full match.'],
  'loot-betrayal':['Побеждайте монстров. Первым достигните уровня 4 в быстрой партии или 8 в полной.',
    'Defeat monsters. Reach level 4 first in a quick game or level 8 in a full game.'],
  'crown-conspiracy':['Постройте самый ценный город. Победу определяют очки, а не число кварталов.',
    'Build the most valuable city. The highest score wins, even with fewer districts.'],
  'seven-horizons':['Стройте город, собирайте науку и сравнивайте охрану. Побеждает лучший счёт за три эпохи.',
    'Build, collect science and compare guards. The highest score after three eras wins.']
} satisfies Record<GameId, [string,string]>;

export default function Lesson({id,ru,close}:{id:GameId;ru:boolean;close:()=>void}) {
  const game=gameById(id), Example=examples[id], steps=scenarios(ru)[id];
  const [step,setStep]=useState(0),[choice,setChoice]=useState<number|null>(null);
  const dialog=useRef<HTMLDialogElement>(null),heading=useRef<HTMLHeadingElement>(null);
  const task=steps[step],solved=choice===task.answer, last=step===steps.length-1;
  useEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    if(dialog.current)dialog.current.scrollTop=0;
  },[step]);
  const go=(n:number)=>{setChoice(null);setStep(n)};
  const pick=(n:number)=>{if(!solved)setChoice(n)};
  const hint=step===0 ? goals[id][ru?0:1] :
    ru?'Выберите одно из двух действий. Ошибку можно исправить.':'Choose an action below. You can try again if you miss.';
  return <dialog ref={dialog} className="lesson" style={themeFor(game)} aria-labelledby="lesson-title" data-testid="practice"
    onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div>
      <header>
        <span className="lesson-symbol"><GameIcon id={id}/></span>
        <div><small>{ru?'Тренировка':'Practice'} · {step+1}/{steps.length}</small><strong>{game.name}</strong></div>
        <button type="button" aria-label={ru?'Закрыть':'Close'} onClick={close}>×</button>
      </header>
      <div className="lesson-progress" aria-hidden="true">{steps.map((_,i)=><i key={i} data-active={step>=i}/>)}</div>
      <section>
        <h2 tabIndex={-1} ref={heading} id="lesson-title">
          <span className="lesson-sr">{step+1}/{steps.length} · </span>{task.prompt}
        </h2>
        <div className="lesson-frame"><Example key={step} step={step} solved={solved} ru={ru} pick={pick}/></div>
        <div className="lesson-options">{task.choices.map((label,i)=>
          <button type="button" key={i} data-testid={'answer-'+i} aria-pressed={choice===i}
            data-correct={solved} aria-disabled={solved} onClick={()=>pick(i)}>
            <b aria-hidden="true">{solved&&i===choice?'✓':choice===i?'×':i+1}</b>{label}
          </button>)}</div>
        <p role="status" data-state={solved?'success':choice!==null?'retry':'hint'}>
          <b>{solved?(ru?'Итог. ':'Result. '):choice!==null?(ru?'Ещё раз. ':'Try again. '):
            step===0?(ru?'Цель игры. ':'Goal. '):''}</b>
          {solved?task.result:choice!==null?task.hint:hint}
        </p>
        <footer>
          <button type="button" onClick={()=>go(step-1)} disabled={!step}>{ru?'Назад':'Back'}</button>
          <button type="button" className="lesson-guide" data-testid="lesson-demo"
            onClick={()=>solved?go(last?0:step):pick(task.answer)}>
            {solved?(last?(ru?'Сначала':'Restart'):(ru?'Повторить':'Replay')):(ru?'Показать ход':'Show move')}
          </button>
          <button type="button" className="lesson-next" data-testid="lesson-next"
            disabled={!solved} onClick={()=>last?close():go(step+1)}>
            {last?(ru?'Готово':'Done'):(ru?'Дальше →':'Next →')}
          </button>
        </footer>
      </section>
    </div>
  </dialog>
}

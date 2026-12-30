import {useEffect,useRef,useState} from 'react';
import {gameById,themeFor,type GameId} from '../catalog';
import {TileExample,IslandExample} from './MapExamples';
import {LootExample,CrownExample,HorizonExample} from './CardExamples';
import {scenarios} from './scenarios';
import './lesson.css';

const examples={'tile-kingdom':TileExample,'island-traders':IslandExample,'loot-betrayal':LootExample,
  'crown-conspiracy':CrownExample,'seven-horizons':HorizonExample};

export default function Lesson({id,ru,close}:{id:GameId;ru:boolean;close:()=>void}){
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
  return <dialog ref={dialog} className="lesson" style={themeFor(game)} aria-labelledby="lesson-title" data-testid="practice"
    onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div>
      <header><span>{ru?'Тренировка':'Practice'} · {game.name}</span>
        <button aria-label={ru?'Закрыть':'Close'} onClick={close}>×</button></header>
      <div className="lesson-progress" aria-hidden="true">{steps.map((_,i)=><i key={i} data-active={step>=i}/>)}</div>
      <h2 tabIndex={-1} ref={heading} id="lesson-title">{step+1}/3 · {task.prompt}</h2>
      <div className="lesson-frame"><Example key={step} step={step} solved={solved} ru={ru} pick={pick}/></div>
      <div className="lesson-options">{task.choices.map((label,i)=>
        <button key={i} data-testid={'answer-'+i} aria-pressed={choice===i} data-correct={solved} aria-disabled={solved} onClick={()=>pick(i)}>
          <b>{i+1}</b>{label}
        </button>)}</div>
      <p role="status" data-correct={solved}>{solved?task.result:choice!==null?task.hint:
        ru?'Выберите действие. Это пример, он не влияет на партию.':'Choose an action. This example does not affect a real match.'}</p>
      <footer>
        <button onClick={()=>go(last&&solved?0:step-1)} disabled={!step}>{last&&solved?(ru?'Повторить':'Replay'):(ru?'Назад':'Back')}</button>
        <button className="lesson-next" data-testid="lesson-next" disabled={!solved} onClick={()=>last?close():go(step+1)}>
          {last?(ru?'Готово':'Done'):(ru?'Дальше →':'Next →')}
        </button>
      </footer>
    </div>
  </dialog>
}

import {useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import type {GameId} from '../catalog';

type Module = typeof import('./Lesson');

// Practice is local. This component deliberately has no session, room or send props.
export function Practice({id,ru}:{id:GameId;ru:boolean}){
  const button=useRef<HTMLButtonElement>(null);
  const [lesson,setLesson]=useState<Module|null>(null);
  const [status,setStatus]=useState<'ready'|'loading'|'failed'>('ready');
  async function open(){
    if(status==='loading')return;
    setStatus('loading');
    try{
      const module=await import('./Lesson');
      // Respect users who dismissed the guide before the lazy chunk arrived.
      if(button.current?.isConnected&&!button.current.closest('dialog:not([open])'))setLesson(module);
      setStatus('ready');
    }catch{setStatus('failed')}
  }
  function close(){
    setLesson(null);
    requestAnimationFrame(()=>button.current?.focus({preventScroll:true}));
  }
  const Component=lesson?.default;
  return <>
    <button ref={button} type="button" className="practice-entry" data-testid={'practice-'+id}
      aria-haspopup="dialog" aria-busy={status==='loading'} onClick={open}>
      <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M6 3v18l15-9z"/></svg>
      {status==='loading'?(ru?'Загружаем…':'Loading…'):status==='failed'?
        (ru?'Попробовать ещё раз':'Try again'):(ru?'Попробовать ход':'Try a turn')}
    </button>
    {Component&&createPortal(<Component id={id} ru={ru} close={close}/>,document.body)}
  </>;
}

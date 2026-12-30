import {lazy,Suspense,useState} from 'react';
import {createPortal} from 'react-dom';
import type {GameId} from '../catalog';
const Lesson=lazy(()=>import('./Lesson'));

export function Practice({id,ru}:{id:GameId;ru:boolean}){
  const [open,setOpen]=useState(false);
  return <>
    <button type="button" className="practice-entry" data-testid={'practice-'+id} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M6 3v18l15-9z"/></svg>
      {ru?'Попробовать ход':'Try a turn'}
    </button>
    {open&&createPortal(<Suspense fallback={null}><Lesson id={id} ru={ru} close={()=>setOpen(false)}/></Suspense>,document.body)}
  </>;
}

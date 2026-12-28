import { createContext, useContext, useEffect, useMemo, useState } from 'react';

// Translate a monotonic browser timestamp to the server's Unix time. Unlike a
// Date.now()-based offset, this remains stable if the device's wall clock jumps.
export type ClockAnchor = { offsetMs: number };
export const ServerClockContext = createContext<ClockAnchor | null>(null);

export function sampleServerClock(serverTime: unknown, receivedAt=performance.now(), localNow=Date.now()): ClockAnchor {
  const epoch=typeof serverTime==='number'&&Number.isFinite(serverTime)?serverTime:localNow;
  return {offsetMs:epoch-receivedAt};
}

export function secondsRemaining(deadline:number|null, clock:ClockAnchor, now=performance.now()):number {
  return deadline===null?0:Math.max(0,Math.ceil((deadline-(clock.offsetMs+now))/1000));
}

export function useCountdown(deadline:number|null, paused=false, interval=500):number {
  const serverClock=useContext(ServerClockContext);
  // Legacy servers and isolated components can still render against the local
  // clock until a fresh STATE arrives with serverTime.
  const fallback=useMemo(()=>sampleServerClock(undefined),[]);
  const [,tick]=useState(0);
  useEffect(()=>{
    if(deadline===null||paused)return;
    const id=setInterval(()=>tick(v=>v+1),interval);
    return ()=>clearInterval(id);
  },[deadline,paused,interval]);
  return secondsRemaining(deadline,serverClock??fallback);
}

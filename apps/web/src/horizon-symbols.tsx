import type {Kind, Material, Discipline} from '../../../packages/games/seven-horizons/src/index';

// A common 24-unit engraving grid keeps the same coins, resources and seals
// legible on a small card, the TV board and in the scoring table.
export type Mark = Kind | Material | Discipline | 'coin' | 'point' | 'check' | 'pause' | 'play' | 'timer' |
 'arrow' | 'close' | 'lock' | 'swap' | 'deck' | 'diversity' | 'crown' | 'city';

const symbols = {
 workshop:<><path d="M5 5 9 2l9 9-4 4-2-2-8 9-2-2 8-9-3-3Z"/><path d="m15 4 2-1 4 4-1 2-3-1-2 2m4 10-3-3m3-2 3 3v3h-3l-2-2"/></>,
 commerce:<><path d="M12 2v13H3Q9 12 12 2Zm3 1 5 10h-5ZM2 17h20l-4 4H6Z"/><path d="M3 22h18"/></>,
 culture:<><path d="M2 9h20L12 3ZM3 20h18M2 22h20M6 12v5m4-5v5m4-5v5m4-5v5"/><circle cx="12" cy="7" r=".5" fill="currentColor"/></>,
 science:<><path d="M17 7c-5-3-12-3-14 0-3 5 12 14 17 10S9 1 4 7m3 9c-1-5 2-14 6-14 5 0 7 15 1 19-4 3-8-4-7-10"/><circle cx="12" cy="12" r="2" fill="currentColor"/></>,
 guard:<><path d="M12 2q6 4 9 4c0 8-2 12-9 16-7-4-9-8-9-16q3 0 9-4Z"/><path d="m12 6 5 2q0 6-5 10Z" fill="currentColor" stroke="none"/></>,
 wood:<path d="M12 2 6 10h3l-5 7h6v5h4v-5h6l-5-7h3Z" fill="currentColor"/>,
 stone:<><path d="M2 17 6 7l7-3 6 4 3 9-5 3H6Z"/><path d="m6 7 6 4 7-3m-7 3-1 9"/></>,
 metal:<path d="M2 16 6 8h13l3 8-5 3H7Zm0 0h15l5-1m-5 1-3-8"/>,
 stars:<><path d="M10 3 8 10l-6 2 6 2 2 7 2-7 6-2-6-2Z"/><path d="M19 2v6m-3-3h6m-3 11v5m-2-2h4"/></>,
 healing:<path d="M3 22Q7 11 15 9M6 17C2 4 14 6 21 2c1 10-3 20-15 15Z"/>,
 craft:<><path d="M10 2h4l1 3 2 1 3-1 2 4-2 2v2l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-2L2 9l2-4 3 1 2-1Z"/><circle cx="12" cy="12" r="3.5"/></>,
 coin:<><circle cx="12" cy="12" r="10" fill="#feedac" stroke="#95501f"/><circle cx="12" cy="12" r="7" fill="#f3b044" stroke="#dc8726" strokeWidth="1.25"/><path d="m12 7 3.2 5-3.2 5-3.2-5Z" fill="#a45717" stroke="none"/></>,
 point:<path d="m12 1 3 7 7 .9-5.3 5 1.4 7.7-6.1-3.9-6.1 3.9L7.3 14 2 8.9 9 8Z" fill="#ffcd69" stroke="#9e5524" strokeWidth="1.6"/>,
 check:<path d="m4 12 5 5L20 6" strokeWidth="3"/>,
 pause:<path d="M8 5v14m8-14v14" strokeWidth="4"/>,
 play:<path d="m6 3 14 9-14 9Z" fill="currentColor"/>,
 timer:<><circle cx="12" cy="14" r="8"/><path d="M10 2h4m-2 0v3m6 3 2-2m-8 4v4l3 1"/></>,
 arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>,
 close:<path d="m5 5 14 14m0-14L5 19"/>,
 lock:<><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/></>,
 swap:<path d="M3 8h17l-5-5m6 13H4l5 5"/>,
 deck:<><rect x="9" y="4" width="12" height="17" rx="2"/><path d="M6 18 2 6l4-1m9 4v6m-3-3h6"/></>,
 diversity:<><path d="m12 2 5 5-5 5-5-5ZM12 12l5 5-5 5-5-5ZM2 12l4-4 4 4-4 4Zm12 0 4-4 4 4-4 4Z"/></>,
 crown:<path d="m2 6 6 5 4-8 4 8 6-5-3 11H5ZM5 20h14" fill="#ffda89" stroke="#ac652c"/>,
 city:<path d="M3 21V10h6V3h6v11h6v7Zm6-11v11m6-7v7m-3-14v2M6 14v2m12 1v1"/>
} satisfies Record<Mark, React.ReactNode>;

export function Seal({icon}:{icon:Mark}){
  return <svg viewBox="0 0 24 24" className={'horizon-seal mark-'+icon} width="20" height="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">{symbols[icon]}</svg>;
}

export function Astrolabe(){
  return <svg className="horizon-astrolabe" viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true">
    <g className="horizon-dial">
      <circle cx="50" cy="50" r="43" strokeWidth="2"/>
      <circle cx="50" cy="50" r="40" strokeWidth="4" strokeDasharray="1 3.19"/>
      <circle cx="50" cy="50" r="35"/>
      {Array.from({length:8},(_,n)=><path key={n} d="M50 0l3 6-3 8-3-8Zm0 19 2 4-2 3-2-3Z" transform={'rotate('+n*45+' 50 50)'} fill="currentColor" stroke="none"/>)}
      <ellipse cx="50" cy="50" rx="33" ry="13" transform="rotate(45 50 50)"/>
      <ellipse cx="50" cy="50" rx="33" ry="13" transform="rotate(-45 50 50)"/>
    </g>
    <path d="m50 17 6 26 26 7-26 7-6 26-6-26-26-7 26-7Z" fill="currentColor"/>
    <circle cx="50" cy="50" r="5" fill="#1e4058"/>
  </svg>;
}

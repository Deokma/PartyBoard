import {useId} from 'react';
import type {Card} from '../../../packages/games/seven-horizons/src/index';

// Twelve plots, filled outwards from the port. Earlier buildings stay in place.
const plots = [300,354,246,408,192,462,138,516,84,570,30,616];
const colors = [
  ['#78b6cf','#ffdfa0','#7eacaa','#4a889b'],
  ['#73abc5','#ffd096','#8195af','#487692'],
  ['#786e9c','#ffbd8b','#957592','#595f8a']
];

function Landmark({card}: {card:Card}) {
  const name=card.template;
  const roof=card.kind==='science'?'#207b82':card.kind==='culture'?'#ad4860':'#b75336';
  const base=<>
    <path d="M-21 0v-28h42V0" fill="#ffe5ae"/>
    <path d="M8 0v-28h13V0" fill="#c2855b"/>
    <path d="M-23-28l8-10h30l8 10z" fill={roof}/>
    <path d="M-14 0v-9a5 5 0 0 1 10 0v9m-10-19v-5h4v5m7 0v-5h4v5m6 0v-5h4v5" fill="#614138"/>
  </>;
  if (name==='grove') return <>
    {[-15,0,14].map((x,i)=><g key={x} transform={'translate('+x+' 0)'}>
      <path d="M0 0v-28" stroke="#70513a" strokeWidth="4"/>
      <ellipse cy={i===1?-33:-24} rx="10" ry={i===1?26:19} fill="#266050"/>
      <ellipse cx="-3" cy={i===1?-37:-28} rx="8" ry={i===1?23:16} fill="#70a752"/>
    </g>)}
  </>;
  if (card.kind==='workshop') return <>
    <path d="M3-26 5-51h10l2 25" fill="#9a5637"/><path d="M3-50h14" stroke="#ebbf8a" strokeWidth="5"/>
    <path d="M10-55q7-8-3-13t1-10" fill="none" stroke="#fff5dc" opacity=".66" strokeWidth="5"/>
    {base}<path d="M-19 0v-12a10 10 0 0 1 20 0V0" fill="#4e3633"/>
    <path d="M-17 0q1-9 5-7l4-9 5 16" fill={name==='forge'?'#ff933e':'#c6a792'}/>
  </>;
  if (card.kind==='commerce') return <>{base}
    {[-21,-13,-5,3,11].map((x,i)=><path key={x} d={'M'+x+'-19h8l2 8q-4 5-8 0Z'} fill={i%2?'#fff5cd':'#ed8731'}/>)}
    {name==='harbor'&&<><path d="M11-37v-27" stroke="#633830" strokeWidth="2"/><path d="M12-64l14 20H12zm-3 5L-2-44H9z" fill="#fff5d5"/></>}
  </>;
  if (card.kind==='guard') return <>
    <path d="M-21 0v-32h42V0" fill="#b88767"/>
    {[-14,14].map(x=><g key={x} transform={'translate('+x+' 0)'}>
      <path d="M-8 0v-44H8V0" fill="#edd4a1"/>
      <path d="M3 0v-44h5V0" fill="#bd8462"/>
      <path d="M-10-40v-10h5v5h5v-5h4v5h3v-5h3v10z" fill="#efcca0"/>
      <path d="M-3-24v-10h3v10" fill="#67483f"/>
    </g>)}
    <path d="M-6 0v-12a6 6 0 0 1 12 0V0M0-30v-34" stroke="#58382d" fill="#69453d" strokeWidth="2"/>
    <path d="M1-64l17 6-17 6" fill={name==='sentinel'?'#ac3434':'#c86a26'}/>
  </>;
  if (name==='festival') return <>
    {base}
    <path d="M-22-52q22 11 44 0M-22-32v-22m44 22v-22" fill="none" stroke="#573e32" strokeWidth="2"/>
    {[-18,-9,0,9,18].map((x,i)=><path key={x} transform={'translate('+x+' '+(-47-Math.abs(x)*.2)+')'}
      d="M-4 0h8L0 9Z" fill={i%2?'#ffcd5a':'#c94d56'}/>)}
  </>;
  if (card.kind==='culture') return <>
    <path d="M-22-41h44v37h-44" fill="#b77057"/>
    {[-17,-6,5,16].map(x=><path key={x} d={'M'+x+'-4v-34'} stroke="#fff0bd" strokeWidth="6"/>)}
    <path d="M-25-38 0-58l25 20z" fill={roof}/>
    <path d="M-24-36h48M-24-3h48" stroke="#ffdea3" strokeWidth="6"/>
    <circle cy="-46" r="4" fill="#ffd478"/>
  </>;
  if (name==='herbs') return <>
    <path d="M-21 0v-30Q0-78 21-30V0Z" fill="#b5e0bc" stroke="#326e66" strokeWidth="3"/>
    <path d="M-20-30h40M-8 0v-30l8-21 8 21V0" fill="none" stroke="#45867a" strokeWidth="3"/>
    <path d="M0 0q-19-4-17-23 13 0 17 20 1-24 18-21Q15-3 0 0" fill="#45874c"/>
  </>;
  if (name==='gears') return <>{base}
    <circle cy="-34" r="13" fill="#c38539" stroke="#fdd785" strokeWidth="6" strokeDasharray="5 3"/>
    <circle cy="-34" r="5" fill="#34616c"/>
  </>;
  return <>{base}
    <path d="M-14-35v-15h28v15" fill="#fff1cd"/>
    <path d="M-17-49a17 17 0 0 1 34 0Z" fill="#266d7b"/>
    <path d="M-13-50q0-12 12-15 6 3 6 15" fill="#3ba399"/>
    <path d="M-17-48h34M0-65v-7" stroke="#ffc96b" strokeWidth="3"/>
    <path d="m0-60 19-14" stroke="#73442e" strokeWidth="6"/>
  </>;
}

export function HorizonCity({built,era}: {built:Card[];era:number}) {
  const id=useId(), [sky,light,ridge,sea]=colors[era-1];
  return <svg className="horizon-skyline" viewBox="0 0 640 124" aria-hidden="true">
    <defs>
      <linearGradient id={id} x2="0" y2="100%"><stop stopColor={sky}/><stop offset="1" stopColor={light}/></linearGradient>
    </defs>
    <path fill={'url(#'+id+')'} d="M0 0h640v90H0z"/>
    <circle cx={112+(era-1)*206} cy="32" r="21" fill="#fff6c2"/>
    <path d="M16 28q17-4 33-4t23 5h23m240-12h63m86 17h120" stroke="#fff8d6" strokeWidth="5" strokeLinecap="round" opacity=".59"/>
    <path fill={ridge} d="M0 34 39 61 74 40 122 73 175 36 201 46 214 42 264 74 332 62 385 70 447 41 469 51 501 35 576 73 640 24V91H0Z"/>
    <path d="m147 54 28-18 25 10-19 1-4-4-8 6zm335-10 19-9 19 10-18-3-7 3z" fill="#fff5db" opacity=".66"/>
    <path d="M0 60q76-15 131 10t115 6q61-17 155 2t144-11q49-17 95-13v40H0" fill="#456962"/>
    <path d="M0 74q45-9 95 3t135-3q80-9 175 6t157-5q37-8 78-2v28H0" fill="#94ac63"/>
    <path fill={sea} d="M0 96h640v28H0z"/>
    <path d="M0 88h640v11H0z" fill="#b38252"/>
    <path d="M0 88h640" stroke="#f3d9a6" strokeWidth="6"/>
    {Array.from({length:14},(_,i)=><path key={i} d={'M'+(15+i*44)+' '+(105+i%3*6)+'h27'} stroke="#f6efcb" strokeWidth="2" opacity=".5"/>)}
    {plots.map((x,i)=><g key={x} transform={'translate('+x+' 86)'}>
      {built[i]?<g key={built[i].id} className="new-landmark" transform={'scale('+(0.84+0.07*built[i].era)+')'}>
        <ellipse rx="25" ry="3" fill="#6b4a3966"/><Landmark card={built[i]}/>
      </g>:<g fill="#4f834c">
        <path d="M-22 0q4-9 12-6 8-11 13 4l8-3 9 5z"/>
        {i%3===0&&<path d="M9 0q-8-12 1-29 9 16 2 29Z" fill="#265d4b"/>}
      </g>}
    </g>)}
    <g transform={'translate('+(64+built.length*43)+' 112)'}>
      <path d="M-16-2h32l-7 6H-8z" fill="#684131"/>
      <path d="M0-4v-22" stroke="#834529" strokeWidth="2"/>
      <path d="M2-24 13-5H2zm-4 5L-12-5h10z" fill="#fff1c0"/>
    </g>
  </svg>;
}

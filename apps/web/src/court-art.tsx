import {memo, type ReactNode} from 'react';
import type {DistrictKind} from '../../../packages/games/crown-conspiracy/src/index';

export const palette = {
  market:{color:'#934217',roof:'#df673d',light:'#ffdfa2',ru:'Торговля',en:'Market'},
  culture:{color:'#624177',roof:'#986bb7',light:'#e6cced',ru:'Культура',en:'Culture'},
  guard:{color:'#8a2c46',roof:'#c3485a',light:'#f8c7ba',ru:'Охрана',en:'Guard'},
  civic:{color:'#14625d',roof:'#209794',light:'#b2e3dd',ru:'Город',en:'Civic'},
} satisfies Record<DistrictKind,{color:string;roof:string;light:string;ru:string;en:string}>;

// The same dies are used on the gold counter, blueprint hand and chronicle.
const marks = {
  crown:<><path d="M4 17 2 6l6 5 4-8 4 8 6-5-2 11Z" fill="#ffc85b" stroke="#996131"/><path d="M5 20h14" stroke="#ffc85b" strokeWidth="2.8"/><path d="m12 10 2 3-2 2-2-2Z" fill="#943f66" stroke="none"/></>,
  star:<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#ffce72" stroke="#a86422"/>,
  coins:<><circle cx="12" cy="12.8" r="10.2" fill="#b46a24" stroke="none"/><circle cx="12" cy="11.5" r="9.5" stroke="#a6652e" fill="#f3a12f"/><circle cx="12" cy="11.5" r="7" stroke="#ffdf81" fill="#ffc940"/><path d="m12 6 4 5.5-4 5.5-4-5.5Z" fill="#ce7821" stroke="none"/></>,
  blueprints:<><path d="M8 3h12l2 3-5 13H5Z" fill="#b7905f" stroke="#855632"/><path d="M4 2h13l2 3-5 14 2 3H3L1 19 6 5H3Z" fill="#fff3cd" stroke="#855632"/><path d="m6 13 5-4 2 4H7l-.5 3h5l1-3M3 19h11" stroke="#97603a"/></>,
  draft:<><path d="M3 6q9 4 18 0v5q0 8-6 6l-3-2-3 2q-6 2-6-6Z"/><path d="m6 11 3 1m6 0 3-1"/></>,
  eye:<><path d="M2 12Q12-2 22 12 12 26 2 12Z"/><circle cx="12" cy="12" r="3.3"/></>,
  build:<path d="M3 21V6h4v4h3V3h4v7h3V6h4v15h-6v-4a3 3 0 0 0-6 0v4Z"/>,
  feather:<><path d="M2 22 16 8m-9 9Q4 4 22 2l-3 8-3 1 1 1q-3 5-10 5Z"/></>,
  check:<path d="m5 12 5 5L20 6" strokeWidth="3"/>,
  close:<path d="M6 6 18 18M6 18 18 6" strokeWidth="2.5"/>,
  pause:<path d="M8 5v14m8-14v14" strokeWidth="3.5"/>,
  play:<path d="m6 4 13 8L6 20Z" fill="currentColor"/>,
  clock:<><circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/></>,
  locked:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/></>,
};
export function CourtGlyph({name}:{name:keyof typeof marks}){
  return <svg viewBox="0 0 24 24" className={'court-glyph cg-'+name} fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{marks[name]}</svg>;
}

export function CourtSeal(){
  return <svg className="court-seal" viewBox="0 0 100 128" fill="none" aria-hidden="true">
    <g stroke="#ffdaa3">
      <path d="M50 10 91 64 50 118 9 64Z" opacity=".55"/>
      <path d="M50 23 84 64 50 105 16 64Z" opacity=".7"/>
      <circle cx="50" cy="64" r="29" strokeDasharray="1 3" strokeWidth="2"/>
      <circle cx="50" cy="64" r="24"/>
      <path d="M20 24 33 37M80 24 67 37M20 104l13-13M80 104 67 91M50 6v32m0 53v31"/>
    </g>
    <path d="M55 45a19 19 0 1 0 12 28Q41 75 55 45Zm10 5 2 7 6 2-6 2-2 7-2-7-6-2 6-2ZM50 7l4 9-4 7-4-7Zm0 98 4 7-4 9-4-9Z" fill="#ffdb99"/>
    <g fill="#ffd68a">{[[18,22],[82,22],[18,106],[82,106],[12,64],[88,64]].map(([x,y])=><circle key={x+'-'+y} cx={x} cy={y} r="2"/>)}</g>
  </svg>;
}

function Flag({x,y}:{x:number;y:number}){
  return <g transform={`translate(${x} ${y})`}><path d="M0 0v-17m0 1 15 3-5 3 4 3L0-8" fill="#e55447"/><circle cy="-17" r="1.6" fill="#ffd666"/></g>;
}
function Tree({x,y,scale=1}:{x:number;y:number;scale?:number}){
  return <g transform={`translate(${x} ${y}) scale(${scale})`}><path d="M0 0v-12" strokeWidth="3"/><path d="M0-37C-2-35-16-5 0-5S3-34 0-37Z" fill="#307975"/><path d="M0-35Q-11-8-1-8Z" fill="#85b477" stroke="none"/></g>;
}
function Windows({x,y,count=2,gap=11}:{x:number;y:number;count?:number;gap?:number}){
  return <g transform={`translate(${x} ${y})`}>
    {Array.from({length:count},(_,i)=><path key={i} transform={`translate(${i*gap} 0)`} d="M0 0v-6a2.6 2.6 0 1 1 5.2 0V0Z" fill={i%3===0?'#ffc653':'#675371'}/>)}
  </g>;
}
function Door({x,y}:{x:number;y:number}){
  return <g transform={`translate(${x} ${y})`}><path d="M-7 0v-10a7 7 0 0 1 14 0V0Z" fill="#85503d" strokeWidth="2"/><path d="M0 0v-16"/><circle cx="3" cy="-6" r="1" fill="#ffd077" stroke="none"/></g>;
}
function Tower({x,y,h=37,castle=false}:{x:number;y:number;h?:number;castle?:boolean}){
  return <g transform={`translate(${x} ${y})`}>
    <path d={`M-11 0v-${h}h22V0Z`} fill="#fff0c8"/>
    <path d={`M4 0v-${h}h6V0Z`} stroke="none" fill="#c69477"/>
    <path d={`M-10 -${h-5}h20`} stroke="#b48163" strokeWidth="3"/>
    <Windows x={-6} y={14-h} gap={8}/>
    {h>36&&<Windows x={-6} y={31-h} gap={8}/>}
    <g transform={`translate(0 -${h})`}>
      {castle?<path d="M-13 0v-10h5v5h6v-5h5v5h6v-5h5V0Z" fill="#edbe8d"/>:<><path d="M-15 0 0-24 15 0Z" fill="currentColor"/><path d="M0-22 6 0h8Z" fill="#3b193e55" stroke="none"/><circle cy="-24" r="2" fill="#ffd46a"/></>}
    </g>
  </g>;
}
function House({x,y,scale=1,children}:{x:number;y:number;scale?:number;children?:ReactNode}){
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-24 0v-33h48V0Z" fill="#ffe5ab"/>
    <path d="M-23-28h46v4h-46Zm40 0h6V0h-6Z" fill="#b07958" opacity=".65" stroke="none"/>
    <path d="M-28-30l11-19h34l11 19Z" fill="currentColor"/>
    <path d="M11-48h5l10 17h-9Z" fill="#331b4055" stroke="none"/>
    <path d="M-25-31h49" stroke="#ffe494" strokeWidth="2"/>
    <path d="M-8-30v-9l8-7 8 7v9Z" fill="#ffdc9b"/><circle cy="-37" r="3.5" fill="#64516c"/>
    {children??<><Windows x={-18} y={-13} gap={31}/><Door x={0} y={0}/></>}
  </g>;
}
function Cloth({x,y}:{x:number;y:number}){
  return <g transform={`translate(${x} ${y})`}>
    <path d="M-21 0v22m42-22v22" strokeWidth="2.5"/>
    <path d="M-26 0l6-9h40l6 9v4H-26Z" fill="#fff1cd"/>
    <path d="M-14-9h6L-10 5h-8ZM-3-9h6L4 5h-8ZM8-9h6l4 14h-8Z" fill="currentColor" stroke="none"/>
    <path d="M-22 15h44v8h-44Z" fill="#b56a42"/>
  </g>;
}
function Landmark({template}:{template:string}){
  switch(template){
    case 'bakers':return <>
      <path d="M86 46V19h10v27m-12-27v-5h14v5Z" fill="#ba734c"/>
      <path d="M91 10q8-1 3-6" fill="none" stroke="#fff4e0" strokeWidth="4"/>
      <House x={72} y={76} scale={1.18}/>
      <House x={32} y={79} scale={.78}/>
      <Cloth x={48} y={59}/>
      <path d="m36 73 4-6q4-3 4 2l-3 4m4 0 4-6q4-3 4 2l-3 4" fill="#f9b743"/>
    </>;
    case 'cloth':return <>
      <Flag x={60} y={22}/>
      <path d="M16 48Q57 37 60 17q4 20 44 31H94v30H26V48Z" fill="#fff2c6"/>
      <path d="M60 18 44 48H30Q51 38 60 18Zm0 0 16 30h14Q69 38 60 18ZM54 48l6-30 6 30Z" fill="currentColor" stroke="none"/>
      <path d="M17 48h86m-75 0v31m64-31v31" strokeWidth="3"/>
      <path d="M28 52Q43 51 49 76H28Zm64 0Q77 51 71 76h21Z" fill="#ab4274"/>
      <Cloth x={60} y={58}/>
      <path d="M41 72h13v9H41Z" fill="#339087"/><path d="M56 72h10v8H56Z" fill="#ffdc6b"/>
    </>;
    case 'harbour':return <>
      <path d="m11 74 40-14 56 10-12 9-36 6Z" fill="#61b2bb"/>
      <Tower x={32} y={70} h={34}/>
      <path d="M21 50h22v8H21Z" fill="#bd4c33"/>
      <path d="M74 63V14l15 5-15 4m-2 2Q58 47 43 57h29Zm6 4q6 20 22 28H78Z" fill="#fff2cb"/><path d="m40 63 64-2-13 13H56Z" fill="#995a38"/>
      <path d="M54 76q5 4 10 0t10 0 10 0 10 0" fill="none" stroke="#fff5be" strokeWidth="2"/>
    </>;
    case 'archive':return <>
      <House x={61} y={73} scale={1.17}><Windows x={-18} y={-12} count={4} gap={10}/></House>
      <path d="M16 76V51h88v25Z" fill="#ffedc5"/>
      <path d="M11 52 24 41h70l15 11Z" fill="currentColor"/>
      <Windows x={22} y={68} gap={10} count={7}/><Door x={60} y={76}/>
      <path d="M49 32q5-2 11 1 6-3 11-1v13q-6-2-11 1-6-3-11-1Zm11 1v13" fill="#fff0b4"/>
    </>;
    case 'gallery':return <>
      <House x={40} y={74} scale={.8}/><House x={77} y={74} scale={1.1}/>
      <path d="M77 72v-20m-11 0 11-16 11 16" fill="#f2bc77"/><Door x={77} y={74}/>
      <path d="m21 83 11-46 12 46m-25-34h27v24H19Z" fill="#fdf4d4" strokeWidth="2"/>
      <path d="m21 70 8-11 5 7 5-5 5 9Z" fill="#48968a"/><circle cx="39" cy="55" r="3" fill="#eca733" stroke="none"/>
    </>;
    case 'observatory':return <>
      <path d="M32 73V43a28 28 0 0 1 56 0v30Z" fill="#ffedbd"/>
      <path d="M29 45a31 29 0 0 1 62 0Z" fill="currentColor"/>
      <path d="M39 37q4-15 21-19m0 25V17q17 7 17 27M28 44h64" fill="none" stroke="#ffda91" strokeWidth="2"/>
      <g transform="translate(66 34) rotate(-35)"><path d="M0-4h39v8H0Zm17-2h22V6H17Zm18-2h7V8h-7Z" fill="#ffc75b"/></g>
      <path d="M31 49h58v24H31Z" fill="#d2bdaf"/><Windows x={37} y={65} gap={10} count={5}/>
      <Door x={60} y={74}/><path d="M49 75h22l7 6H42Z" fill="#f2c99e"/>
    </>;
    case 'lookout':return <>
      <Tower x={57} y={76} h={57} castle/><Flag x={57} y={20}/>
      <path d="M44 76V43h26v33m-31-33V31h7v6h6v-6h10v6h6v-6h7v12Z" fill="#f0c39a"/>
      <Door x={57} y={76}/><path d="m44 44-12 3v18l6-4 6 4Z" fill="currentColor"/>
      <path d="M21 72h22v5H21ZM71 69h28v6H71Z" fill="#bf8d7b"/>
    </>;
    case 'armory':return <>
      <Tower x={85} y={71} h={42}/><House x={48} y={77} scale={1.13}/>
      <path d="M34 77V61a14 14 0 0 1 28 0v16Z" fill="#613d52"/>
      <path d="M41 76q-5-6 2-9l3 2 4-11q14 15 4 18Z" fill="#ff9342" stroke="none"/>
      <path d="M71 53q12 4 24 0v11q0 8-12 15-12-7-12-15Z" fill="currentColor"/>
      <path d="M83 56v17m-8-11h16" stroke="#fff0af" strokeWidth="3"/>
    </>;
    case 'citadel':return <>
      <Flag x={60} y={24}/><Tower x={60} y={68} castle h={42}/>
      <path d="M26 76V42h68v34Z" fill="#efc296"/>
      <Tower x={29} y={74} h={34}/><Tower x={91} y={74} h={34}/>
      <path d="M39 51v-9h6v4h7v-4h6v4h7v-4h6v4h5v-4h5v9Z" fill="#c78e76"/>
      <Door x={60} y={76}/><path d="m60 35 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#ffd67f"/>
    </>;
    case 'fountain':return <>
      <ellipse cx="60" cy="69" rx="39" ry="12" fill="#d2bfa8"/>
      <ellipse cx="60" cy="66" rx="39" ry="11" fill="#7fccce"/>
      <path d="M49 68q12-19 0-29H71q-12 10 0 29Z" fill="#f8c584"/>
      <path d="M38 40q22 28 44 0Z" fill="#ffe0a2"/><ellipse cx="60" cy="39" rx="22" ry="4" fill="#70cdd3"/>
      <path d="M52 39Q50 20 60 12q10 8 8 27Z" fill="#edb44f"/>
      <path d="M55 32q-18-23-19 6m30-6q17-23 18 6M44 44Q31 34 31 64m44-20q15-9 15 20" fill="none" stroke="#e1fff6" strokeWidth="3"/>
    </>;
    case 'hall':return <>
      <Flag x={60} y={26}/><path d="M20 73V43h80v30Z" fill="#ac8570"/>
      <Windows x={27} y={61} gap={12} count={6}/>
      {[22,40,73,91].map(x=><path key={x} d={`M${x} 71V45h7v26Z`} fill="#ffe8b5"/>)}
      <path d="M13 44 60 22l47 22Z" fill="currentColor"/><path d="M15 45h90m-89 29h88l5 5H11Z" fill="#ffda8b" strokeWidth="2"/>
      <circle cx="60" cy="36" r="6" fill="#ffc75e"/><Door x={60} y={73}/>
    </>;
    case 'palace':return <>
      <path d="M37 73V34a23 23 0 0 1 46 0v39Z" fill="#fff0c5"/>
      <path d="M34 35Q31 23 60 8q28 14 26 27Z" fill="currentColor"/>
      <path d="M60 8v27m0-27q19 16 15 27M60 8Q41 24 45 35m-12 0h54" fill="none" stroke="#ffd484" strokeWidth="2"/>
      <Tower x={28} y={75} h={32}/><Tower x={92} y={75} h={32}/>
      <Windows x={41} y={50} gap={11} count={4}/>
      <path d="M41 76V58h38v18ZM38 58l22-12 22 12Z" fill="#ffd688"/>
      <Door x={60} y={76}/>
    </>;
    default:return <House x={60} y={76} scale={1.32}/>;
  }
}

export const DistrictArt=memo(function DistrictArt({kind,template=''}:{kind:DistrictKind;template?:string}){
  return <svg aria-hidden="true" className="district-art" viewBox="0 0 120 94" color={palette[kind].roof}>
    <ellipse cx="61" cy="82" rx="51" ry="8" fill="#44244055"/>
    <g stroke="#503444" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M6 72v7l51 11h7l50-11v-7Z" fill="#997576"/>
      <path d="m6 72 49-14h7l52 14-50 13h-7Z" fill="#9db06b"/>
      <path d="m6 73 51 12h7l49-12" stroke="#ffe5a0" fill="none"/>
      <Tree x={17} y={71} scale={.88}/><Tree x={103} y={71} scale={.95}/>
      <Tree x={95} y={68} scale={1.2}/>
      <Landmark template={template}/>
      <path d="M17 77q-3-6 3-6 3-6 7 0 6 0 4 7Zm69 2q-1-6 4-6 3-6 7 0 6 0 4 4Z" fill="#78a06b"/>
    </g>
  </svg>;
});

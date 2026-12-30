import {useId} from 'react';
import {TilePreview} from '../board/Board';
import {IslandArt} from '../island-art';
import {ResourceGlyph} from '../IslandBoard';
import './map-examples.css';

type Props={step:number; solved:boolean; ru:boolean; pick:(index:number)=>void};

function Spot({x,y,index,label,pick}:{x:number;y:number;index:number;label:string;pick:Props['pick']}) {
  return <button type="button" className="map-spot" style={{left:x/3.6+'%',top:y/1.8+'%'}}
    aria-label={label} onClick={()=>pick(index)}>{index+1}</button>;
}

export function TileExample({step,solved,ru,pick}:Props) {
  const placing=!step&&!solved, scoring=step===2&&solved;
  return <div className="map-lesson"><div className="map-stage">
    <div className="map-land">
      <TilePreview tileId="city-cap" rotation={1}/>
      {placing?<div className="map-gap">?</div>:<TilePreview tileId="city-cap" rotation={3} className={!step?'map-enter':''}/>}
    </div>
    {placing&&[3,0].map((r,i)=><div key={r} className="map-piece" style={{top:i?'54%':'5%'}}>
      <TilePreview tileId="city-cap" rotation={r}/>
      <button type="button" onClick={()=>pick(i)} aria-label={i?(ru?'Город сверху':'City on top'):(ru?'Город слева':'City on left')}>{i+1}</button>
    </div>)}
    {step===1&&!solved&&<>
      <Spot x={224} y={90} index={0} label={ru?'Поле':'Field'} pick={pick}/>
      <Spot x={164} y={90} index={1} label={ru?'Город':'City'} pick={pick}/>
    </>}
    {step>0&&<svg className="map-scene" viewBox="0 0 360 180" aria-hidden="true">
      <circle cx="309" cy="90" r="31" fill="#94602d" stroke="#fff1ba" strokeWidth="4"/>
      {step===1&&solved||step===2&&!solved?
        <path d="M302 82a10 10 0 1 1 14 0L329 88l-4 9-7-3 5 16h-10l-4-9-4 9h-10l5-16-7 3-4-9Z"
          fill="none" stroke="#f4d493" strokeDasharray="4 3" strokeWidth="2"/>:null}
      <g className={'map-pawn'+(step===1&&solved||step===2&&!solved?' on-city':'')}>
        <path d="M-7-8a10 10 0 1 1 14 0L20-2l-4 9-7-3 5 16H4L0 11l-4 9h-10l5-16-7 3-4-9Z" fill="#2262b4" stroke="#fff7df" strokeWidth="3" strokeLinejoin="round"/>
      </g>
      {scoring&&<g className="map-enter">
        {[88,206].map(x=><g key={x}><circle cx={x} cy="91" r="24" fill="#ffda67" stroke="#70461c" strokeWidth="3"/><text x={x} y="99">+2</text></g>)}
      </g>}
    </svg>}
  </div></div>;
}

function House({x,y,town,other=false}:{x:number;y:number;town?:boolean;other?:boolean}){
  const color=other?'#e35239':'#2668c6';
  return <g transform={'translate('+x+' '+y+')'} stroke="#523429" strokeWidth="2" strokeLinejoin="round">
    <ellipse rx="20" ry="7" fill="#643617" opacity=".35"/>
    <path d="M-15 4V-12L0-24 15-12V4Z" fill="#fff3ca"/>
    <path d="M-20-10 0-28 20-10 14-7 0-19-14-7Z" fill={color}/>
    <path d="M-4 4V-6h8V4Z" fill="#99512b"/>
    {town&&<g className="map-enter">
      <path d="M9 5V-23H25V5Z" fill="#fff9de"/>
      <path d="M17-35V-48l14 5-14 3M5-22l12-16 12 16Z" fill={color}/>
      <path d="M17-14v9" strokeWidth="4"/>
    </g>}
  </g>;
}

export function IslandExample({step,solved,ru,pick}:Props) {
  const uid=useId().replace(/:/g,'')+'demo';
  const built=step>0||solved, town=step===2&&solved;
  return <div className="map-lesson map-sea"><div className="map-stage">
    <svg className="map-scene" viewBox="0 0 360 180" aria-hidden="true">
      <IslandArt uid={uid}/>
      <rect x="-300" width="960" height="180" fill={'url(#'+uid+'waves)'}/>
      <use href={'#'+uid+'boat'} transform="translate(22 147) scale(.56)"/>
      <polygon points="123,29 177,60 177,122 123,153 69,122 69,60" fill="#ffda66" stroke="#fff3bf" strokeWidth="9" strokeLinejoin="round"/>
      <use href={'#'+uid+'grain-scene'} x="123" y="80"/>
      <circle cx="123" cy="118" r="18" stroke="#91572d" strokeWidth="2" fill="#fff5cd"/>
      <text x="123" y="126" style={{fill:'#ad3728'}}>8</text>
      <House x={69} y={60} other/>
      {built&&<g className={!step?'map-enter':''}>
        <path d="M177 60V121" stroke="#563422" strokeWidth="12" strokeLinecap="round"/>
        <path d="M177 60V121" stroke="#3976ce" strokeWidth="8" strokeLinecap="round"/>
        <House x={177} y={60} town={town}/>
      </g>}
      {!step?<use href={'#'+uid+'boat'} transform="translate(281 109) scale(1.45)"/>:<>
        <rect x="223" y="31" width="125" height="118" rx="18" fill="#ffefc3" stroke="#b48143" strokeWidth="3"/>
        {step===1&&[3,5].map((n,i)=><g key={n} transform={'translate('+(256+59*i)+' 67)'}>
          <rect x="-22" y="-22" width="44" height="44" rx="8" fill="#fffdf3" stroke="#9e7342" strokeWidth="2"/>
          {[[-11,-11],[0,0],[11,11],[11,-11],[-11,11]].slice(0,n).map(([x,y])=><circle key={x+','+y} cx={x} cy={y} r="4" fill="#413327"/>)}
        </g>)}
        {step===2&&<><text x="253" y="74">2</text><text x="306" y="74">2</text></>}
        <text className={solved?'map-enter':''} x={step===1&&solved?268:285} y="128">{solved?(town?'1 → 2':'+1'):'?'}</text>
      </>}
    </svg>
    {!built&&<>
      <Spot x={123} y={29} index={0} label={ru?'Рядом с соседом':'Adjacent corner'} pick={pick}/>
      <Spot x={177} y={60} index={1} label={ru?'Через один угол':'Two corners away'} pick={pick}/>
    </>}
    {step===1&&solved&&<div className="map-good map-enter"><ResourceGlyph terrain="grain"/></div>}
    {step===2&&<><div className="map-good map-ore"><ResourceGlyph terrain="ore"/></div>
      <div className="map-good map-wheat"><ResourceGlyph terrain="grain"/></div></>}
  </div></div>;
}

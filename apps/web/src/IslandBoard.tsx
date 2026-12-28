import {memo,useId,useMemo,useRef,useEffect} from 'react';
import {IslandArt} from './island-art';
import {createIsland,worldPoint,center, type Island, type Terrain} from '../../../packages/games/island-traders/src/topology';
import type {PublicIsland,Resource} from '../../../packages/games/island-traders/src/index';
export type BuildMode='outposts'|'roads'|'towns'|'storm';
export const resourceInfo:Record<Terrain,{fill:string;side:string;icon:string;ru:string;en:string}>={wood:{fill:'#80bc5b',side:'#3e884c',icon:'♠',ru:'Дерево',en:'Wood'},clay:{fill:'#ffad73',side:'#c66a46',icon:'▧',ru:'Глина',en:'Clay'},grain:{fill:'#ffdb69',side:'#eba03d',icon:'✳',ru:'Зерно',en:'Grain'},wool:{fill:'#c8df71',side:'#93bd50',icon:'◇',ru:'Шерсть',en:'Wool'},ore:{fill:'#b9c9d6',side:'#7c92aa',icon:'⬡',ru:'Руда',en:'Ore'},lagoon:{fill:'#74e3d2',side:'#23a8a5',icon:'≈',ru:'Лагуна',en:'Lagoon'}};
/** Hand-drawn resource emblems shared by inventory, terrain legend and trade. */
export function ResourceGlyph({terrain}:{terrain:Terrain}){
 return <svg viewBox="0 0 32 32" fill="none" stroke="#493e2e" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
 {terrain==='wood'?<><path d="m5 23 15-14 7 7-15 14Z" fill="#976a42"/><ellipse cx="9" cy="26" rx="5" ry="4" transform="rotate(-42 9 26)" fill="#e5b97b"/><path d="m7 9 10-7 9 7h-5l6 7H6l6-7Z" fill="#387753" stroke="#23553f"/></>:terrain==='clay'?<><path d="M3 16 15 10l14 6v10l-14 5L3 25Z" fill="#b66247"/><path d="M3 16l12 5 14-5-14-6Z" fill="#e6a17b"/><path d="M15 21v10M9 19v9m13-9v9" stroke="#813f34"/><path d="M8 10 20 4l9 5-12 6Z" fill="#e9ae84"/></>:terrain==='grain'?<><path d="M16 30V4M16 25 6 18m10 1 10-8M16 13 7 6" stroke="#8f672b" strokeWidth="2"/><path d="M16 11Q11 6 16 1q5 5 0 10M14 16Q4 16 4 7q10 1 10 9m4 5q0-9 10-12 1 9-10 12M14 25Q4 25 4 16q10 1 10 9" fill="#f8d579"/></>:terrain==='wool'?<><path d="M7 13Q2 7 10 5q3-6 9 0 10-1 11 9l-5 11H7Q0 23 3 17Z" fill="#fff3da"/><path d="M10 24v5m12-5v5" stroke="#554c3c" strokeWidth="3"/><path d="M23 12q9-1 7 8-3 6-8 0Z" fill="#746957"/><circle cx="27" cy="16" r="1.3" fill="#fff2da" stroke="none"/></>:terrain==='ore'?<><path d="m3 24 5-15 12-6 10 14-4 11-13 3Z" fill="#7c8f92"/><path d="m8 9 10 8 12 0-10-14Z" fill="#c4d0cf"/><path d="m18 17-5 14m5-14 8 11" stroke="#4f686e"/><path d="m8 9-5 15 10 7 5-14Z" fill="#97aaae"/></>:<path d="M2 10q7-5 14 0t14 0M2 18q7-5 14 0t14 0M2 26q7-5 14 0t14 0" stroke="#e9f8ec" strokeWidth="2.7"/>}
 </svg>
}
export const resourceLabel=(r:Resource,ru:boolean)=>resourceInfo[r][ru?'ru':'en'];
type P={x:number;y:number};
const pts=(p:P[])=>p.map(q=>q.x.toFixed(2)+','+q.y.toFixed(2)).join(' ');

// Project each shared vertex once. Roads, buildings, hit areas and terrain all read
// from this table, so changes to the viewing angle cannot move the legal targets.
function projectIsland(island:Island,iso:boolean){
 const scale=iso?56:54,angle=iso?Math.PI/12:0,c=Math.cos(angle),s=Math.sin(angle);
 const project=({x,y}:P):P=>({x:scale*(x*c-y*s)*(iso?1.13:1),y:scale*(x*s+y*c)*(iso?.77:1)});
 const vertices=Object.fromEntries(Object.entries(island.vertices).map(([id,v])=>[id,project(worldPoint(v))]));
 const centers=Object.fromEntries(island.tiles.map(t=>[t.id,project(center(t))]));
 const tiles=[...island.tiles].sort((a,b)=>centers[a.id].y-centers[b.id].y);
 const corners=Object.values(vertices);
 const w=Math.max(...corners.map(p=>p.x))+25,h=Math.max(...corners.map(p=>p.y))+25;
 const view=[-w,-h,2*w,2*h+(iso?8:0)].join(' ');
 // The outer edges of this hex grid form one closed ring. Follow their clockwise
 // orientation to build the beaches and shadow independently of inner seams.
 const next=new Map<string,string>();
 for(const t of tiles)t.edges.forEach((id,i)=>{
   if(island.edges[id].tiles.length===1)next.set(t.vertices[i],t.vertices[(i+1)%6]);
 });
 const ring:P[]=[];
 let v=next.keys().next().value!;
 for(let i=0;i<next.size;i++){ring.push(vertices[v]);v=next.get(v)!}
 return {vertices,centers,tiles,view,rim:pts(ring)};
}
const Sea=memo(function Sea({uid,rim,iso}:{uid:string;rim:string;iso:boolean}){
 const ref=(key:string)=>'#'+uid+key;
 return <g aria-hidden="true">
   <rect x="-780" y="-360" width="1560" height="720" fill={'url('+ref('water')+')'}/>
   <g strokeLinejoin="round" fill="none">
     <polygon points={rim} stroke="#49c6bd" strokeWidth="112" opacity=".34"/>
     <polygon points={rim} stroke="#6bdfc9" strokeWidth="67" opacity=".5"/>
     <polygon points={rim} stroke="#bbf5d2" strokeWidth="43" opacity=".62"/>
   </g>
   <rect x="-1300" y="-720" width="2600" height="1440" fill={'url('+ref('waves')+')'}/>
   {iso&&<>
    <path d="M-630 135C-445 252-207 119-311 47S-453-85-382-131Q-286-177-269-221M315-214Q360-140 341-73C321 14 478 27 498-85M264 263C262 150 328 171 441 104" stroke="#e6ffec" strokeWidth="1.5" strokeDasharray="2 7" opacity=".51" strokeLinecap="round" fill="none"/>
    <use href={ref('rose')} x="-330" y="-122" opacity=".8"/>
    <use href={ref('gulls')} x="-270" y="-55" opacity=".9"/>
    <use href={ref('gulls')} x="274" y="115" opacity=".86"/>
    <g transform="translate(-315 92) scale(1.05)"><g className="island-sail"><use href={ref('boat')}/></g></g>
    <g transform="translate(345 -63) scale(-.84 .84)"><g className="island-sail island-sail-second"><use href={ref('boat')}/></g></g>
    <g transform="translate(266 167) scale(-.58 .58)"><g className="island-sail"><use href={ref('boat')}/></g></g>
   </>}
   <g strokeLinejoin="round" transform={iso?'translate(0 10)':undefined}>
     <polygon points={rim} stroke="#165466" strokeWidth="24" opacity=".27" transform="translate(4 4)"/>
     <polygon points={rim} stroke="#efffe7" strokeWidth="24"/>
     <polygon points={rim} fill="#eed79d" stroke="#e4b46e" strokeWidth="17"/>
     <polygon points={rim} fill="#eed79d" stroke="#fff1ba" strokeWidth="12"/>
   </g>
 </g>
});
function Building({x,y,color,town,animate}:{x:number;y:number;color:string;town:boolean;animate:boolean}){
 return <g transform={'translate('+x+' '+y+') scale('+(town?1.13:1)+')'}>
   <g className={animate?'island-built':undefined} strokeLinejoin="round">
     <ellipse cx="4" cy="3" rx="20" ry="7" fill="#153742" opacity=".5"/>
     <path d="M-14 3V-11L-3-19 10-17 16-11V2L1 7Z" fill="#fff3cd" stroke="#413828" strokeWidth="1.7"/>
     <path d="M1 6v-17l14-4V1Z" fill="#e1ae78"/>
     <path d="M-18-10-7-23 8-24 19-11 0-8-7-17-14-8Z" fill={color} stroke="#403636" strokeWidth="1.9"/>
     <path d="M-7-22 8-23 17-12 0-10Z" fill="#18091a" opacity=".14"/>
     <path d="M-15-11-7-22 8-23" stroke="#fff6de" strokeWidth="1.7" fill="none"/>
     <path d="M-10 3V-4q3-5 6 0v9m9-7V-7h3v5m3-1v-5h2v5" fill="#65422f"/>
     <circle cx="-7" cy="-10" r="2" fill={color}/>
     <path d="M-15 2 0 6 16 1l-1 4L0 9-15 6Z" fill={color} stroke="#59403b" strokeWidth="1"/>
     {town&&<>
       <path d="M8 3v-22h13V1L15 4Z" fill="#fff1c8" stroke="#3b372d" strokeWidth="1.4"/>
       <path d="M15 4v-22h5V1" fill="#cd9768"/>
       <path d="M5-18 14-30 23-19 16-15Z" fill={color} stroke="#30372b" strokeWidth="1.6"/>
       <path d="M12-11v6m6-7v6m-4-23v-8" stroke="#594437" strokeWidth="2"/>
       <path d="m15-37 12 3-12 3Z" fill={color} stroke="#574438"/>
     </>}
   </g>
 </g>
}
function Road({a,b,color,animate}:{a:P;b:P;color:string;animate:boolean}){
 const path='M'+a.x+' '+a.y+' L'+b.x+' '+b.y;
 return <g className={animate?'island-laid':undefined} fill="none" strokeLinecap="round">
   <path d={path} pathLength="1" stroke="#122d3f" strokeWidth="12" opacity=".5" transform="translate(1 2)"/>
   <path d={path} pathLength="1" stroke="#58382d" strokeWidth="10"/>
   <path d={path} pathLength="1" stroke={color} strokeWidth="8"/>
   <path d={path} pathLength="1" stroke="#fff6d5" strokeWidth="1.8" opacity=".68" transform="translate(0 -2)"/>
 </g>
}
function TileNumber({value,producing,uid,iso}:{value:number;producing:boolean;uid:string;iso:boolean}){
 const hot=value===6||value===8;
 return <g transform={'translate(0 '+(iso?15:16)+')'}>
  {producing&&<circle r="19" fill="none" stroke="#fff8b6" strokeWidth="3" className="island-harvest"/>}
  <circle cy="2.5" r="15.5" fill="#593919" opacity=".6"/>
  <circle r="15" fill={producing?'#ffcd49':'url(#'+uid+'coin)'} stroke={producing?'#fffbd6':'#986233'} strokeWidth={producing?2.7:1.2}/>
  <text fontSize={iso?16.5:18} fontWeight="950" textAnchor="middle" dy=".36em" fill={hot?'#bb362b':'#233748'}>{value}</text>
 </g>;
}
function Storm(){
 return <g transform="translate(0 -14)" fill="#43506d" stroke="#182e45" strokeWidth="1.5" strokeLinejoin="round">
   <path d="M-25 0q0-12 11-11 8-15 20-9 5 1 7 6 13-1 13 10 0 10-11 10h-31q-9-1-9-6Z"/>
   <path d="M-17 0q-4-8 7-8 8-16 20-6Q-3-16-6-4Z" fill="#a2bccf" stroke="none"/>
   <path d="m0-7-8 14h6l-5 10 15-14H2l5-10Z" fill="#ffdb53"/>
 </g>
}
export function IslandBoard({game,iso=false,colors={},mode,selected,onSelect,ru=false}:{game:PublicIsland;iso?:boolean;colors?:Record<string,string>;mode?:BuildMode;selected?:string|null;onSelect?:(id:string)=>void;ru?:boolean}){
 const uid=useId().replace(/:/g,'')+'-';
 const {view,rim,tiles,vertices,centers}=useMemo(()=>projectIsland(game.island,iso),[game.island,iso]);
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true},[]);
 const legal=mode?game.legal[mode]:[];
 const rolled=game.dice?game.dice[0]+game.dice[1]:null;
 const midpoint=(id:string)=>{const e=game.island.edges[id],a=vertices[e.a],b=vertices[e.b];return{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
 return <svg className={'island-map '+(iso?'isometric':'flat')} data-testid="island-board" viewBox={view} role={onSelect?'group':'img'} aria-label={ru?'Карта острова':'Island map'}>
   <IslandArt uid={uid}/>
   <defs>
     {Object.entries(resourceInfo).map(([k,c])=><linearGradient key={k} id={uid+k} x1="0" x2=".45" y1="0" y2="1"><stop stopColor={c.fill}/><stop offset="1" stopColor={c.side}/></linearGradient>)}
   </defs>
   <Sea uid={uid} rim={rim} iso={iso}/>
   {iso&&<g strokeLinejoin="round">
     <polygon points={rim} transform="translate(0 11)" fill="#ac6943" stroke="#865235" strokeWidth="1"/>
     <polygon points={rim} transform="translate(0 8)" fill="#e1a15e"/>
     {tiles.flatMap(t=>t.edges.map((id,i)=>{
       if(game.island.edges[id].tiles.length!==1)return null;
       const a=vertices[t.vertices[i]],b=vertices[t.vertices[(i+1)%6]];
       return <polygon key={id} points={pts([a,b,{x:b.x,y:b.y+10},{x:a.x,y:a.y+10}])} fill={a.y>b.y?'#9a552b':'#e9ad67'} opacity=".7"/>;
     }))}
   </g>}
   {tiles.map(t=>{
     const poly=t.vertices.map(id=>vertices[id]),p=centers[t.id],storm=t.id===game.stormTile;
     const producing=t.number!==null&&t.number===rolled&&!storm;
     return <g key={t.id}>
       <title>{resourceInfo[t.terrain][ru?'ru':'en']} {t.number}</title>
       <polygon points={pts(poly)} fill={'url(#'+uid+t.terrain+')'} stroke="#6f5f3d" strokeWidth="1.5" strokeLinejoin="round"/>
       <polygon points={pts(poly.map(a=>({x:p.x+(a.x-p.x)*.97,y:p.y+(a.y-p.y)*.97})))} stroke="#fff3b7" fill="none" opacity=".68" strokeWidth="1.5" strokeLinejoin="round"/>
       {producing&&<polygon className="island-producing" points={pts(poly)} stroke="#fff7ae" strokeWidth="4.3" fill="#fff783" fillOpacity=".27"/>}
       <g transform={'translate('+p.x+' '+p.y+')'}>
         <g transform={t.terrain==='lagoon'?'scale(1 .95)':'translate(0 -10) scale('+(iso?'1 .93':'.98 1.03')+')'}>
           <use href={'#'+uid+t.terrain+'-scene'}/>
         </g>
         {t.number!==null&&<TileNumber value={t.number} producing={producing} uid={uid} iso={iso}/>}
         {storm&&<Storm/>}
       </g>
     </g>
   })}
   {Object.entries(game.roads).map(([id,owner])=>{
      const e=game.island.edges[id];
      return <Road key={id} a={vertices[e.a]} b={vertices[e.b]} color={colors[owner]??'#d17955'} animate={mounted.current}/>;
   })}
   {Object.entries(game.buildings).sort(([a],[b])=>vertices[a].y-vertices[b].y).map(([id,b])=>
     <Building key={id+b.kind} {...vertices[id]} color={colors[b.owner]??'#d17955'} town={b.kind==='town'} animate={mounted.current}/>
   )}
   {legal.map((id,i)=>{
      const p=mode==='roads'?midpoint(id):mode==='storm'?centers[id]:vertices[id],chosen=selected===id;
      const y=p.y-(mode==='storm'?14:0);
      return <g key={id} transform={'translate('+p.x+' '+y+')'} data-testid={'island-marker-'+i} role="button" tabIndex={0} aria-label={(ru?'Позиция ':'Position ')+(i+1)} aria-pressed={chosen}
        onClick={()=>onSelect?.(id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect?.(id)}}}>
        <circle r={mode==='roads'?20:25} fill="transparent"/>
        {chosen&&<circle r="20" fill="#f57b32" stroke="#fffbce" strokeWidth="3"/>}
        <circle r={chosen?16:12.3} fill={chosen?'#ffe16a':'#0a515f'} stroke={chosen?'#934a1d':'#fffbe8'} strokeWidth="2.2"/>
        <text dy=".35em" fontSize={chosen?16:13.6} fontWeight="900" fill={chosen?'#55341d':'#fffbe6'} textAnchor="middle" pointerEvents="none">{i+1}</text>
      </g>
   })}
 </svg>
}
const previewIsland=createIsland(()=>.42);
export function IslandPreview(){
 return <div className="island-preview"><IslandBoard iso game={{island:previewIsland,roads:{},buildings:{},stormTile:null,legal:{outposts:[],roads:[],towns:[],storm:[]}} as unknown as PublicIsland}/><span>ISLAND TRADERS</span></div>
}

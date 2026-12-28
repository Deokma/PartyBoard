import {createRoot} from 'react-dom/client';
import {CardFace} from './Dungeon';
import {createGame} from '../../../packages/games/loot-betrayal/src/index';
import {DungeonIllustration,artKeyForMonster} from './DungeonIllustrations';
export function showDungeonGallery(){
 document.body.replaceChildren();document.body.style.cssText='margin:0;background:#20332d';
 const host=document.createElement('main');host.style.cssText='width:100%;padding:20px;box-sizing:border-box;color:#f5e5c6;background:#20332d;font-family:system-ui';document.body.appendChild(host);
 const g=createGame(['a','b'],false,()=>.5);
 const all=[...g.deck,...g.players.flatMap(p=>p.hand)].sort((a,b)=>Number(a.id.split('-')[0])-Number(b.id.split('-')[0]));
 const cards=[...new Map(all.map(c=>[c.en,c])).values()];
 const monsters=[...new Map(g.doors.flatMap(d=>d.kind==='monster'?[[d.monster.icon,d.monster] as const]:[])).values()].sort((a,b)=>a.power-b.power);
 createRoot(host).render(<><h1 style={{fontSize:25,margin:'0 0 12px',fontFamily:'Lora,serif'}}>Loot &amp; Betrayal — колода</h1><div data-testid="gallery-cards" style={{display:'grid',gridTemplateColumns:'repeat(5,minmax(0,1fr))',gap:10}}>{cards.map(c=><div className={'loot-card full-card '+c.kind} key={c.en}><CardFace card={c} ru allowed compact/></div>)}</div><h2 style={{margin:'20px 0 10px'}}>Монстры подземелья</h2><section data-testid="gallery-monsters" style={{display:'grid',gridTemplateColumns:'repeat(6,minmax(0,1fr))',gap:10}}>{monsters.map(m=><div key={m.icon} style={{background:'#e8d0a2',border:'3px solid #ae8552',padding:6,borderRadius:9,color:'#49362a'}}><DungeonIllustration kind={artKeyForMonster(m)}/><strong style={{fontFamily:'Lora,serif',display:'block',fontSize:14,textAlign:'center',marginTop:5}}>{m.name} · {m.power}</strong></div>)}</section></>);
}

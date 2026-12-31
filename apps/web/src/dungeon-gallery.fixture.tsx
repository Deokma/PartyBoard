import {createRoot} from 'react-dom/client';
import {CardFace} from './Dungeon';
import {handTemplates,doorTemplates,monsters} from '../../../packages/games/loot-betrayal/src/cards';
import {describeAbility} from '../../../packages/games/loot-betrayal/src/abilities';
import {DungeonIllustration,artKeyForMonster} from './DungeonIllustrations';
import {encounterArt} from './dungeonEncounters';
const grid={display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(168px,1fr))',gap:10};
const tile={background:'#e8d0a2',border:'3px solid #ae8552',padding:6,borderRadius:9,color:'#49362a'};
const title={fontFamily:'Lora,serif',display:'block',fontSize:14,textAlign:'center' as const,marginTop:5};
const encounters={forge:['Кузница на колёсах','Сохранить снаряжение и взять 1 карту или отдать слабейший предмет за 3 карты.'],chest:['Сундук с печатью','Взять 1 карту или потерять уровень за 3 карты.'],trader:['Призрак-меняла','Сохранить руку или сбросить старейшую карту и взять 2.'],sanctuary:['Тайный приют','Взять 2 карты себе или дать каждому герою по 1 карте.']} as const;
export function showDungeonGallery(){
 document.body.replaceChildren();document.body.style.cssText='margin:0;background:#20332d';
 const host=document.createElement('main');host.style.cssText='width:100%;padding:20px;box-sizing:border-box;color:#f5e5c6;background:#20332d;font-family:system-ui';document.body.appendChild(host);
 const cards=handTemplates.map((card,i)=>({...card,id:'card-'+i}));
 const doors=doorTemplates.filter(d=>d.kind!=='monster');
 createRoot(host).render(<>
 <h1 style={{fontSize:25,margin:'0 0 12px',fontFamily:'Lora,serif'}}>Loot &amp; Betrayal — 168 карт</h1>
 <h2>Карты руки · {cards.length}</h2><div data-testid="gallery-cards" style={grid}>{cards.map(c=><div className={'loot-card full-card '+c.kind} key={c.en}><CardFace card={c} ru allowed/></div>)}</div>
 <h2 style={{margin:'20px 0 10px'}}>Монстры подземелья · {monsters.length}</h2><section data-testid="gallery-monsters" style={grid}>{monsters.map(m=><div key={m.en} style={tile}><DungeonIllustration kind={artKeyForMonster(m)} identity={{family:'monster',name:m.en}}/><strong style={title}>{m.name} · Сила {m.power}</strong><p>Добыча: {m.reward} карт{m.ability?' · '+describeAbility(m.ability,true):''}</p></div>)}</section>
 <h2 style={{margin:'20px 0 10px'}}>Сокровища, ловушки и события · {doors.length}</h2><section data-testid="gallery-doors" style={grid}>{doors.map((d,i)=>d.kind==='encounter'?<div key={d.id} style={tile}><DungeonIllustration kind={encounterArt[d.id]} identity={{family:'encounter',name:d.id}}/><strong style={title}>{encounters[d.id][0]}</strong><p>{encounters[d.id][1]}</p></div>:<div key={d.en??i} style={tile}><DungeonIllustration kind={d.kind==='loot'?'treasure':'trap'} identity={d.en?{family:'door',name:d.en}:undefined}/><strong style={title}>{d.name}</strong><p>{d.kind==='loot'?'Взять '+(d.count??2)+' карт':d.ability?describeAbility(d.ability,true):'Потеря: '+(d.count??1)+' '+(d.effect==='hand'?'карт':d.effect==='gear'?'предмет':'уровень')}</p></div>)}</section>
 </>);
}

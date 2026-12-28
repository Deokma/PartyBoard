import {createRoot} from 'react-dom/client';
import {RoleArt} from './Court';
import {HorizonArt} from './Horizon';
import {ROLES} from '../../../packages/games/crown-conspiracy/src/index';
import type {Kind} from '../../../packages/games/seven-horizons/src/index';
const cards:readonly [string,Kind][]=[['grove','workshop'],['kiln','workshop'],['forge','workshop'],['caravan','commerce'],['harbor','commerce'],['festival','culture'],['theater','culture'],['observatory','science'],['herbs','science'],['gears','science'],['watch','guard'],['sentinel','guard']];
export function showNewArtGallery(){
 const frame=document.createElement('main');frame.style.cssText='width:100%;padding:20px;background:#263e38;color:#fff4d9;box-sizing:border-box;font-family:system-ui';document.body.replaceChildren(frame);
 createRoot(frame).render(<><h1 style={{fontSize:26,margin:'0 0 9px',color:'#f9dfb2'}}>Crown &amp; Conspiracy — семь тайных ролей</h1><div data-testid="court-art-gallery" style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:9}}>{ROLES.map(r=><div key={r.id} style={{padding:6,border:'2px solid #c6a474',background:'#f7e5bc',borderRadius:9,color:'#3c392e'}}><RoleArt role={r.id}/><strong style={{display:'block',textAlign:'center',fontSize:13}}>{r.name}</strong></div>)}</div><h2 style={{fontSize:23,margin:'22px 0 10px',color:'#f9dfb2'}}>Seven Horizons — развитие цивилизаций</h2><div data-testid="horizon-art-gallery" style={{display:'grid',gridTemplateColumns:'repeat(4,minmax(0,1fr))',gap:10}}>{cards.map(([template,kind])=><div key={template} style={{border:'2px solid #bdab77',borderRadius:8,overflow:'hidden',background:'#f2e4bc',color:'#403e34'}}><HorizonArt template={template} kind={kind}/><strong style={{display:'block',textAlign:'center',fontSize:12,padding:5}}>{template}</strong></div>)}</div></>)
}

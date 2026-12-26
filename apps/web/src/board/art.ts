import { TILE_DEFS, type TileDef } from '../../../../packages/games/tile-kingdom/src/index';

export const TILE_SIZE = 100;
export type XY = [number, number];
type Feature = TileDef['features'][number];
let memo = new Map<string, HTMLCanvasElement>();
const hash = (s: string) => { let h = 2166136261; for(const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function rng(seed:number) { return () => {seed = Math.imul(seed,1664525)+1013904223|0; return (seed>>>0)/4294967296;} }
export function featureAnchor(feature:Feature):XY {
  const [x,y] = feature.anchor;
  if (Math.abs(x)<=1 && Math.abs(y)<=1) return [x*100,y*100];
  return [x,y];
}
export function rotatePoint([x,y]:XY, rotation:number):XY {
  for(let i=0;i<((rotation%4)+4)%4;i++) [x,y]=[100-y,x];
  return [x,y];
}
function portPoint(port:number):XY {
  const a=[17,50,83][port%3]??50;
  switch (Math.floor(port/3)) {case 0:return [a,0];case 1:return [100,a];case 2:return [100-a,100];default:return [0,100-a];}
}
function line(ctx:CanvasRenderingContext2D, points:XY[], color:string, width:number) {
  if(!points.length)return;
  ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
}
function polygon(ctx:CanvasRenderingContext2D, points:XY[], fill:string) {
  if(!points.length)return;
  ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function ellipse(ctx:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,c:string) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();
}
function tree(ctx:CanvasRenderingContext2D,x:number,y:number,r:number){
  ellipse(ctx,x+1.4,y+1.8,r*1.1,r*.7,'#213d2870');
  ctx.fillStyle='#644d31';ctx.fillRect(x-.65,y-1,r*.45,r*1.2);
  ellipse(ctx,x,y,r,r*.91,'#294a32');ellipse(ctx,x-.7,y-.9,r*.8,r*.78,'#487144');
  ellipse(ctx,x-r*.25,y-r*.38,r*.36,r*.34,'#87a761');
}
function roof(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,color:string) {
  ctx.fillStyle='#4b3b2a56';ctx.fillRect(x+1.3,y+1.5,w,h);
  ctx.fillStyle='#ceb88a';ctx.fillRect(x,y,w,h);
  polygon(ctx,[[x-0.8,y+h*.34],[x+w/2,y-2],[x+w+.8,y+h*.34],[x+w,y+h],[x,y+h]],color);
  line(ctx,[[x+w/2,y-1],[x+w/2,y+h-.3]],'#ebbc7f',.55);
  line(ctx,[[x,y+h],[x+w,y+h]],'#774f38',.85);
}
function cityPolys(f:Feature):XY[][] {
  const anchor=featureAnchor(f);
  const sides=[...new Set(f.ports.map(n=>Math.floor(n/3)))];
  if(sides.length===4)return [[[0,0],[100,0],[100,100],[0,100]]];
  return sides.map(side=>{
    const [x,y]=rotatePoint(anchor,4-side);
    const p:XY[]=[[0,0],[100,0],[82,12],[x+12,y+11],[x-12,y+11],[18,12]];
    return p.map(([a,b])=>rotatePoint([Math.max(0,Math.min(100,a)),Math.max(0,Math.min(100,b))],side));
  });
}
function drawCity(ctx:CanvasRenderingContext2D, f:Feature, random:()=>number) {
  const polygons=cityPolys(f);if(!polygons.length)return;
  ctx.save();
  ctx.beginPath();
  for(const p of polygons){ctx.moveTo(...p[0]);p.slice(1).forEach(q=>ctx.lineTo(...q));ctx.closePath();}
  ctx.strokeStyle='#4b4e34';ctx.lineWidth=5;ctx.lineJoin='round';ctx.stroke();
  ctx.strokeStyle='#d2c49b';ctx.lineWidth=2.9;ctx.stroke();
  ctx.clip();ctx.fillStyle='#c2a776';ctx.fillRect(0,0,100,100);
  // Paved court and hand-set ochre roof tiles, clipped to the individual city.
  for(let i=0;i<80;i++) {
    const x=random()*100,y=random()*100;ctx.fillStyle=i%3?'#a88e6160':'#e2cb9380';ctx.fillRect(x,y,3+random()*5,1.5);
  }
  for(let j=8;j<98;j+=13) for(let i=8;i<98;i+=13) {
    const x=i+(random()-.5)*5,y=j+(random()-.5)*5;
    roof(ctx,x,y,5+random()*6,5+random()*5,['#a45d3a','#7f6048','#a77a49','#834335'][Math.floor(random()*4)]!);
  }
  ctx.restore();
  // Towers straddle the exposed walls, never the seam between matching city tiles.
  const inside=(x:number,y:number)=>polygons.some(p=>{
    let hit=false;
    for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}
    return hit;
  });
  for(const p of polygons)for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    if(l<6||(a[0]===b[0]&&(a[0]===0||a[0]===100))||(a[1]===b[1]&&(a[1]===0||a[1]===100)))continue;
    for(let d=5;d<l-2;d+=12){
      const x=a[0]+dx*d/l,y=a[1]+dy*d/l;
      if(x<2||x>98||y<2||y>98||inside(x-dy*2/l,y+dx*2/l)===inside(x+dy*2/l,y-dx*2/l))continue;
      ellipse(ctx,x+.9,y+1.2,2.4,2.4,'#6c6341a0');
      ellipse(ctx,x,y,2.1,2.1,'#d7c49c');
      ellipse(ctx,x-.1,y-.2,1.3,1.3,'#9b8b68');
      ellipse(ctx,x-.6,y-.7,.55,.55,'#e7d8b8');
    }
  }
  if(f.shields){
    const [x,y]=featureAnchor(f);
    polygon(ctx,[[x-5,y-7],[x+5,y-7],[x+4.4,y+1],[x,y+5],[x-4.4,y+1]],'#66472c');
    polygon(ctx,[[x-4,y-6],[x+4,y-6],[x+3.4,y+1],[x,y+4],[x-3.4,y+1]],'#7793b1');
    ctx.fillStyle='#e3c36f';ctx.fillRect(x-1,y-5,2,7);ctx.fillRect(x-3,y-2,6,2);
  }
}
function drawRoad(ctx:CanvasRenderingContext2D,f:Feature) {
  const [x,y]=featureAnchor(f);
  for(const [w,c] of [[11,'#677341'],[8,'#8e7950'],[6.1,'#cfb37a'],[3.5,'#dfc99a']] as [number,string][]){
    ctx.beginPath();
    for(const n of f.ports){
      const [px,py]=portPoint(n);
      const cp:XY=[px===0?18:px===100?82:px,py===0?18:py===100?82:py];
      ctx.moveTo(px,py);ctx.quadraticCurveTo(cp[0],cp[1],x,y);
    }
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
  }
  if(f.ports.length>2){ellipse(ctx,x,y,6,6,'#a8915d');ellipse(ctx,x,y,4.2,4.2,'#decc9b');}
}
function monastery(ctx:CanvasRenderingContext2D,f:Feature){
  const [x,y]=featureAnchor(f);
  ellipse(ctx,x+2,y+2,12,10,'#3850328a');ellipse(ctx,x,y,11.5,9,'#b7b17e');
  roof(ctx,x-8,y-5,16,12,'#825648');
  ctx.fillStyle='#e0ceb0';ctx.fillRect(x-3.5,y-12,7,10);
  polygon(ctx,[[x-4.5,y-12],[x,y-17],[x+4.5,y-12]],'#674d49');
  ctx.fillStyle='#382d2a';ctx.fillRect(x-1.2,y-9.5,2.4,4);
  line(ctx,[[x,y-17],[x,y-21]],'#66583b',.9);
  line(ctx,[[x-2,y-19],[x+2,y-19]],'#66583b',.9);
}
export function tileCanvas(tileId:string):HTMLCanvasElement {
  let existing=memo.get(tileId);if(existing)return existing;
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=192;
  const ctx=canvas.getContext('2d')!;ctx.scale(1.92,1.92);
  const def=TILE_DEFS[tileId];
  const random=rng(hash(tileId));
  ctx.fillStyle='#779256';ctx.fillRect(0,0,100,100);
  // Layered brushwork is generated from original seeded geometric art.
  for(let i=0;i<24;i++){
    const x=random()*100,y=random()*100,rx=4+random()*14,ry=3+random()*10;
    const points:XY[]=[];
    for(let n=0;n<11;n++){const a=n*2*Math.PI/11,k=.64+random()*.46;points.push([x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k]);}
    polygon(ctx,points,['#a7af7036','#4c694636','#c5bc7936'][i%3]);
  }
  for(let i=0;i<350;i++){const x=random()*100,y=random()*100;ctx.fillStyle=i%3===0?'#d8c78466':'#476a4248';ctx.fillRect(x,y,.35+random()*1.3,.3+random()*.9);}
  for(let i=0;i<28;i++){const x=random()*100,y=random()*100;line(ctx,[[x-1.6,y+.8],[x-.2,y-1.2],[x+.3,y+.3],[x+1.4,y-.6]],'#43634266',.45);}
  // Groves and cultivated patches, restrained enough not to interrupt the board readability.
  for(let n=0;n<3;n++) {
    const x=12+random()*76,y=12+random()*76;
    if(n===0){ctx.save();ctx.translate(x,y);ctx.rotate((random()-.5)*.8);ctx.fillStyle='#bba86392';ctx.fillRect(-6,-4,12,8);for(let z=-5;z<=5;z+=2)line(ctx,[[z,-3],[z,3]],'#ddd39a',.6);ctx.restore();}
    else for(let j=0;j<4;j++) tree(ctx,x+(random()-.5)*12,y+(random()-.5)*9,1.9+random()*2);
  }
  if(def){def.features.filter(f=>f.kind==='road').forEach(f=>drawRoad(ctx,f));def.features.filter(f=>f.kind==='city').forEach(f=>drawCity(ctx,f,random));def.features.filter(f=>f.kind==='monastery').forEach(f=>monastery(ctx,f));}
  // Discrete beveled tile seam: no opaque border along the artwork.
  line(ctx,[[.5,99.5],[.5,.5],[99.5,.5]],'#f7e9bc65',.7);
  line(ctx,[[.5,99.5],[99.5,99.5],[99.5,.5]],'#29291695',.8);
  memo.set(tileId,canvas);return canvas;
}

import { TILE_DEFS, type TileDef } from '../../../../packages/games/tile-kingdom/src/index';
import { roadCurves, roadPath, roadRut, sampleRoad, roadSeam, paintBevel, terminalPoint, hasTerminalVillage } from './roads';

export const TILE_SIZE = 100;
export const TILE_TEXTURE_SIZE = 384;
export type XY = [number, number];
type Feature = TileDef['features'][number];
const memo = new Map<string, HTMLCanvasElement>();
const hash = (s: string) => { let h = 2166136261; for(const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function rng(seed:number) { return () => {seed = Math.imul(seed,1664525)+1013904223|0; return (seed>>>0)/4294967296;} }
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export function featureAnchor(feature:Feature):XY {
  const [x,y] = feature.anchor;
  if (Math.abs(x)<=1 && Math.abs(y)<=1) return [x*100,y*100];
  return [x,y];
}
export function rotatePoint([x,y]:XY, rotation:number):XY {
  for(let i=0;i<((rotation%4)+4)%4;i++) [x,y]=[100-y,x];
  return [x,y];
}
function line(ctx:CanvasRenderingContext2D, points:XY[], color:string, width:number) {
  if(!points.length)return;
  ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
}
function polygon(ctx:CanvasRenderingContext2D, points:XY[], fill:string) {
  if(!points.length)return;
  ctx.beginPath();ctx.moveTo(...points[0]);points.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();
}
function ellipse(ctx:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,c:string|CanvasGradient) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();
}
function randomBlob(ctx:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string,random:()=>number,n=10){
  const points:XY[]=[];
  for(let i=0;i<n;i++){const a=i*2*Math.PI/n,k=.66+random()*.42;points.push([x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k]);}
  polygon(ctx,points,color);
}
// Original terrain: deterministic multi-scale brush noise, without importing game
// artwork or letting decorative texture change the edge/feature geometry.
function landscape(ctx:CanvasRenderingContext2D,random:()=>number){
  const n=TILE_TEXTURE_SIZE;
  const noise=(grid:number)=>{
    const data=Array.from({length:(grid+1)*(grid+1)},random);
    return (x:number,y:number)=>{
      const ax=x*grid,ay=y*grid,ix=Math.min(grid-1,Math.floor(ax)),iy=Math.min(grid-1,Math.floor(ay));
      const smooth=(t:number)=>t*t*(3-2*t);
      const u=smooth(ax-ix),v=smooth(ay-iy),k=iy*(grid+1)+ix;
      return (data[k]*(1-u)+data[k+1]*u)*(1-v)+(data[k+grid+1]*(1-u)+data[k+grid+2]*u)*v;
    };
  };
  const broad=noise(5),med=noise(12),fine=noise(39),image=ctx.createImageData(n,n);
  for(let j=0;j<n;j++){
    const y=j/(n-1);
    for(let i=0;i<n;i++){
      const x=i/(n-1), grain=random()-.5;
      const a=broad(x,y)-.5,b=med(x,y)-.5,c=fine(x,y)-.5;
      // Noise contours softly fade to a neutral common hue at the seams.
      const distance=Math.min(x,y,1-x,1-y),edge=clamp(distance*7,0,1);
      const shift=(a*42+b*18+c*12)*(.46+.54*edge)+grain*6;
      const gold=(a*.7+b*.3)*19;
      const k=(j*n+i)*4;
      image.data[k]=clamp(124+shift+gold,70,181);
      image.data[k+1]=clamp(144+shift*.82,91,188);
      image.data[k+2]=clamp(78+shift*.65-gold*.18,44,124);
      image.data[k+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
  // Fine hand-hatched grass, wildflowers and weathered stone chips; subtle at distance.
  for(let i=0;i<300;i++){
    const x=random()*100,y=random()*100;
    const c=['#d8c88457','#52673a69','#879c5364','#b9ac6a62'][i%4];
    line(ctx,[[x,y],[x+(random()-.5)*1.6,y-.4-random()*1.1]],c,.12+random()*.19);
  }
  for(let i=0;i<32;i++){
    const x=2+random()*96,y=2+random()*96;
    ellipse(ctx,x+.22,y+.26,.33,.23,'#4c633f74');
    ellipse(ctx,x,y,.3,.2,i%5===0?'#ead3a6bd':'#bcb778ba');
  }
}
function tree(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,random:()=>number,kind=0){
  // One direction of sunlight; organic crowns with shadows and layered paint.
  ellipse(ctx,x+r*.57,y+r*.73,r*1.25,r*.65,'#30442672');
  line(ctx,[[x,y+r*.15],[x+r*.08,y+r*.85]],'#665038',.34);
  const dark=['#2d4b31','#394d2c','#3e5532'][kind%3],mid=['#4f713b','#657941','#637b3b'][kind%3],lit=['#94a967','#c1ad6b','#9bac5d'][kind%3];
  randomBlob(ctx,x,y,r*1.05,r*.93,dark,random,13);
  for(let j=0;j<7;j++){
    const a=random()*Math.PI*2,k=random()*.58;
    const tx=x+Math.cos(a)*r*k-r*.08,ty=y+Math.sin(a)*r*k-r*.1;
    randomBlob(ctx,tx,ty,r*(.31+random()*.22),r*(.3+random()*.22),mid,random,8);
  }
  for(let j=0;j<7;j++){
    const a=random()*Math.PI*2,k=random()*.62;
    ellipse(ctx,x+Math.cos(a)*r*k-r*.19,y+Math.sin(a)*r*k-r*.2,r*(.09+random()*.13),r*(.08+random()*.13),lit+'bb');
  }
  line(ctx,[[x-r*.64,y-r*.25],[x-r*.44,y-r*.62],[x-r*.18,y-r*.72]],lit+'9a',.19);
}
function farm(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,angle:number,random:()=>number){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const pts:XY[]=[[-w/2,-h/2],[w*.45,-h*.48],[w*.52,h*.39],[w*.32,h*.5],[-w*.53,h*.42]];
  polygon(ctx,pts,'#49583150');
  const shadow:XY[]=pts.map(([a,b])=>[a+.55,b+.6]);polygon(ctx,shadow,'#514f3470');
  polygon(ctx,pts,'#af9555');
  ctx.beginPath();ctx.moveTo(...pts[0]);pts.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.clip();
  const colors=['#d3bd72','#997743','#bf9d54','#d4c082'];
  for(let a=-w/2;a<w/2;a+=1.35){
    line(ctx,[[a,-h/2],[a+.15,h/2]],'#73663f',.68);
    line(ctx,[[a+.38,-h/2],[a+.48,h/2]],colors[Math.floor(random()*colors.length)],.41);
    for(let b=-h/2;b<h/2;b+=1.2)ellipse(ctx,a+.7,b+random()*.6,.18,.23,'#d7c78cba');
  }
  ctx.restore();
  // hedgerow along the sunny side; no decorative line crosses actual tile edges.
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  line(ctx,[[-w*.5,h*.45],[w*.31,h*.49]],'#6c793f',.53);ctx.restore();
}
function drawRoad(ctx:CanvasRenderingContext2D,f:Feature,random:()=>number,village=false) {
  const paths=roadCurves(f,village);
  // One smooth surface and continuous ruts all the way through a joined road.
  // The shoulders and bed retain identical width at every rotated edge port.
  for(const [w,c] of [[10.5,'#4b633d75'],[8.7,'#6c6341'],[7.5,'#ab925b'],[6.2,'#d2ba7c']] as [number,string][]){
    roadPath(ctx,paths);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
  }
  ctx.strokeStyle='#98784b88';ctx.lineWidth=.32;
  for(const side of [-1,1])roadRut(ctx,paths,side,1.33,f.ports.length===1);
  for(const p of paths){
    for(let i=0;i<35;i++){
      const q=sampleRoad(p,random()),a=(random()-.5)*4.5;
      ellipse(ctx,q.x+q.dx*a,q.y+q.dy*a,.14+random()*.3,.1+random()*.2,i%3===0?'#8f774b8a':'#ead6a49c');
    }
    for(let i=0;i<7;i++){
      const q=sampleRoad(p,.08+i*.13),a=(random()<.5?-1:1)*(4+random()*.3);
      if(q.x>2&&q.x<98&&q.y>2&&q.y<98)ellipse(ctx,q.x+q.dx*a,q.y+q.dy*a,.32,.2,'#6b7245');
    }
  }
  roadSeam(ctx,f,paths,6.2,'#d2ba7c');
}
function cityPolys(f:Feature):XY[][] {
  const anchor=featureAnchor(f);
  const sides=[...new Set(f.ports.map(n=>Math.floor(n/3)))];
  if(sides.length===4)return [[[0,0],[100,0],[100,100],[0,100]]];
  return sides.map(side=>{
    const [x,y]=rotatePoint(anchor,4-side);
    const p:XY[]=[[0,0],[100,0],[90,7],[79,13],[x+13,y+11],[x+6,y+13],[x-8,y+12],[x-13,y+7],[20,12],[8,7]];
    return p.map(([a,b])=>rotatePoint([clamp(a,0,100),clamp(b,0,100)],side));
  });
}
function pathPolys(ctx:CanvasRenderingContext2D,polys:XY[][]){
  ctx.beginPath();for(const p of polys){ctx.moveTo(...p[0]);p.slice(1).forEach(q=>ctx.lineTo(...q));ctx.closePath();}
}
function isInside(polys:XY[][],x:number,y:number){
  return polys.some(p=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;});
}
function building(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,random:()=>number,palette=0){
  const colors=[['#b27b51','#905034','#ce9968'],['#ba8c57','#805137','#daaa73'],['#9b6552','#704c44','#b9826c'],['#ae7252','#914733','#d1986b']][palette%4];
  ctx.fillStyle='#59472b6e';
  polygon(ctx,[[x+.2,y+h*.32],[x+w+2.7,y+h*.32],[x+w+2.9,y+h+2.4],[x+2.1,y+h+2.7]],'#51432d65');
  polygon(ctx,[[x,y+h*.26],[x+w,y+h*.26],[x+w,y+h],[x,y+h]],'#ccb58d');
  polygon(ctx,[[x+w-1.6,y+h*.28],[x+w,y+h*.28],[x+w,y+h],[x+w-1.6,y+h-.2]],'#92795a');
  polygon(ctx,[[x-.6,y+h*.2],[x+w*.5,y-1.6],[x+w*.5,y+h*.69],[x-.6,y+h*.68]],colors[0]);
  polygon(ctx,[[x+w*.5,y-1.6],[x+w+.6,y+h*.2],[x+w+.6,y+h*.68],[x+w*.5,y+h*.69]],colors[1]);
  line(ctx,[[x+w*.5,y-1.6],[x+w*.5,y+h*.70]],colors[2],.36);
  for(let a=.12;a<.8;a+=.17){
    const ry=y+h*a;
    line(ctx,[[x-.3,ry],[x+w*.48,ry-.14]],'#eec28e49',.16);
    line(ctx,[[x+w*.52,ry-.14],[x+w+.35,ry]],'#4e3b2b65',.15);
  }
  for(let a=1.2;a<w-1;a+=2.2){
    ctx.fillStyle='#624b36';ctx.fillRect(x+a,y+h*.8,.58,.67);
    ctx.fillStyle='#e2d4a9';ctx.fillRect(x+a-.12,y+h*.79,.12,.75);
  }
  if(random()<.36 && w>3){ctx.fillStyle='#c1ab89';ctx.fillRect(x+w*.16,y+h*.02,.83,1.3);ctx.fillStyle='#755b44';ctx.fillRect(x+w*.16,y+h*.02,.83,.3);}
}
function wallTower(ctx:CanvasRenderingContext2D,x:number,y:number,r:number){
  ellipse(ctx,x+1,y+1.15,r*1.07,r*.86,'#433e2a99');
  ellipse(ctx,x+.15,y+.28,r,r*.91,'#827760');
  ellipse(ctx,x,y,r*.89,r*.8,'#d5c6a4');
  ellipse(ctx,x,y,r*.55,r*.49,'#b1aa8d');
  ellipse(ctx,x+.05,y+.08,r*.32,r*.29,'#776d58');
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,px=x+Math.cos(a)*r*.77,py=y+Math.sin(a)*r*.66;
    ctx.fillStyle=i<3?'#ece1be':'#bbb08f';ctx.fillRect(px-.27,py-.26,.54,.51);
  }
  line(ctx,[[x-r*.5,y-r*.52],[x-r*.17,y-r*.69],[x+r*.16,y-r*.66]],'#fff0d0',.32);
}
function drawWallEdges(ctx:CanvasRenderingContext2D,polys:XY[][]){
  const exposed: {a:XY;b:XY}[]=[];
  for(const p of polys)for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    if(l<1||(a[0]===b[0]&&(a[0]===0||a[0]===100))||(a[1]===b[1]&&(a[1]===0||a[1]===100)))continue;
    // Keep only exposed portions of the union, not the boundaries of overlapping city lobes.
    let prev:XY|null=null;
    for(let d=.55;d<=l+.35;d+=.65){
      const x=a[0]+dx*Math.min(d,l)/l,y=a[1]+dy*Math.min(d,l)/l;
      const visible=isInside(polys,x-dy*.65/l,y+dx*.65/l)!==isInside(polys,x+dy*.65/l,y-dx*.65/l);
      if(visible){if(prev)exposed.push({a:prev,b:[x,y]});prev=[x,y];}else prev=null;
    }
  }
  for(const [w,c,ox,oy] of [[3.5,'#4a4b31aa',.5,.75],[2.65,'#89775c',0,0],[2.05,'#c7b793',0,0],[.65,'#eee0b9',-.28,-.38]] as [number,string,number,number][]){
    ctx.beginPath();for(const {a,b} of exposed){ctx.moveTo(a[0]+ox,a[1]+oy);ctx.lineTo(b[0]+ox,b[1]+oy);}
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke();
  }
  for(let i=0;i<exposed.length;i++){
    const {a,b}=exposed[i],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
    if(i%3===0){ctx.fillStyle='#958467';ctx.fillRect(x-.26,y-.23,.52,.45);}
    if(i%20===6&&x>3&&x<97&&y>3&&y<97)wallTower(ctx,x,y,2.1);
  }
}
function drawShield(ctx:CanvasRenderingContext2D,x:number,y:number) {
  const shape=(d:number):XY[]=>[[x-5+d,y-6+d],[x+5-d,y-6+d],[x+4.4-d,y+1],[x,y+5-d],[x-4.4+d,y+1]];
  polygon(ctx,shape(-.6),'#3b3b2cb8');
  polygon(ctx,shape(0),'#e3c587');
  polygon(ctx,shape(1),'#365e78');
  polygon(ctx,[[x-3.5,y-4.5],[x-.5,y-4.5],[x-.5,y+2],[x-3.1,y+.3]],'#47788b');
  line(ctx,[[x,y-4.2],[x,y+2.5]],'#efcf77',.86);
  line(ctx,[[x-2.7,y-1.1],[x+2.7,y-1.1]],'#efcf77',.83);
}
function drawCity(ctx:CanvasRenderingContext2D, f:Feature, random:()=>number) {
  const polys=cityPolys(f);if(!polys.length)return;
  ctx.save();pathPolys(ctx,polys);ctx.clip();
  const ground=ctx.createLinearGradient(0,0,100,100);ground.addColorStop(0,'#cab98b');ground.addColorStop(.52,'#bca77d');ground.addColorStop(1,'#a99673');ctx.fillStyle=ground;ctx.fillRect(0,0,100,100);
  // Courtyards paved in irregular cut stone.
  for(let row=0;row<85;row++)for(let col=0;col<55;col++){
    const px=col*1.9+(row%2)*.9,py=row*1.25;
    if(!isInside(polys,px,py))continue;
    ctx.fillStyle=['#a88f68','#ddcda7','#cdb891','#b9a17c','#bea984'][Math.floor(random()*5)];
    ctx.fillRect(px+.1,py+.11,1.63,.98);
  }
  // An old town is composed of tiny varied houses around open squares and alleys.
  for(let row=0;row<10;row++)for(let col=0;col<13;col++){
    const x=1+col*8.15+(row%2)*2+(random()-.5)*2.1,y=1+row*10+(random()-.5)*1.9;
    if(!isInside(polys,x+2.8,y+2.8)||!isInside(polys,x+6,y+6)||random()<.19)continue;
    const w=4.2+random()*2.2,h=5.1+random()*2.4;
    building(ctx,x,y,w,h,random,Math.floor(random()*4));
    if(random()<.19&&isInside(polys,x+w+1,y+h))ellipse(ctx,x+w+.8,y+h,.65,.56,'#607340');
  }
  const [ax,ay]=featureAnchor(f);
  if(isInside(polys,ax,ay)){
    ellipse(ctx,ax+.48,ay+.48,2.15,1.65,'#77765a77');
    ellipse(ctx,ax,ay,1.8,1.4,'#dbcaab');
    ellipse(ctx,ax,ay,.99,.73,'#748e87');
    ellipse(ctx,ax-.24,ay-.2,.27,.25,'#d1e2b9');
  }
  ctx.restore();
  drawWallEdges(ctx,polys);
  if(f.shields)drawShield(ctx,ax,ay);
}
function monastery(ctx:CanvasRenderingContext2D,f:Feature,random:()=>number){
  const [x,y]=featureAnchor(f);
  // Walled cloister: cobbled courtyard, slate nave, central tower and kitchen garden.
  ellipse(ctx,x+2.2,y+2,15,12,'#273b2783');
  polygon(ctx,[[x-13,y-8],[x+10,y-8],[x+12,y+9],[x-12,y+10]],'#bbaa82');
  line(ctx,[[x-13,y-8],[x-12,y+10],[x+12,y+9],[x+10,y-8]],'#7e7759',1.25);
  for(let i=0;i<35;i++){const px=x-11+random()*22,py=y-7+random()*16;ctx.fillStyle='#d5c59c99';ctx.fillRect(px,py,.53,.27);}
  building(ctx,x-8,y-4.4,16,11,random,2);
  building(ctx,x-2.6,y-9.2,5.3,8.2,random,2);
  polygon(ctx,[[x-4,y-8],[x,y-14],[x+4,y-8],[x,y-6]],'#535953');
  polygon(ctx,[[x-4,y-8],[x,y-14],[x,y-6]],'#84847a');
  line(ctx,[[x,y-14],[x,y-17]],'#5b5340',.49);line(ctx,[[x-1.2,y-15.5],[x+1.2,y-15.5]],'#5b5340',.49);
  ctx.fillStyle='#5e554b';ctx.fillRect(x-.9,y-5.8,1.8,1.9);
  ellipse(ctx,x,y+7.5,1.6,1.2,'#aaa07c');
  ellipse(ctx,x,y+7.4,.95,.62,'#718f82');
  for(const dx of [-10.2,9.3])tree(ctx,x+dx,y+6,1.7,random,1);
  wallTower(ctx,x-12,y+9,1.7);wallTower(ctx,x+11,y+8.8,1.7);
}
function roadEnds(ctx:CanvasRenderingContext2D,roads:Feature[],random:()=>number,village:boolean){
  // Cobblestone thresholds announce a terminal road, not an arbitrary dead end.
  // At a junction each approach ends at an independent entrance to a wayside inn.
  for(const f of roads)if(f.ports.length===1){
    const [x,y]=terminalPoint(f,village);
    const c=roadCurves(f,village)[0],q=sampleRoad(c,1);
    ellipse(ctx,x,y,4.0,4.0,'#84694b');
    ellipse(ctx,x,y,3.5,3.5,'#c0aa82');
    for(let i=0;i<12;i++){
      const a=i/12*Math.PI*2;
      ellipse(ctx,x+Math.cos(a)*2.65,y+Math.sin(a)*2.65,.43,.32,i%3===0?'#937f62':'#decca4');
    }
    for(const d of [-1,1]){
      const bx=x+q.dx*d*3.1,by=y+q.dy*d*3.1;
      ellipse(ctx,bx+.4,by+.45,.88,.84,'#584937');ellipse(ctx,bx,by,.74,.68,'#e1cfa5');
    }
  }
  if(village){
    // Separate paved approaches surround a recognizable tiny settlement without
    // drawing an invisible scoring connector between its independent roads.
    ellipse(ctx,50.7,50.8,9.0,8.8,'#48513b7e');
    ellipse(ctx,50,50,8.45,8.45,'#8e8060');
    ellipse(ctx,50,50,7.85,7.85,'#c0ad85');
    building(ctx,45,43.6,10,9.2,random,0);
    ellipse(ctx,50,55.4,1.7,1.45,'#706d56');ellipse(ctx,50,55.25,1.1,.94,'#799a8e');
  }
}
export function drawExpansionIcons(ctx:CanvasRenderingContext2D,def:TileDef|undefined){
 if(!def)return;
 for(const f of def.features){
   const icons:string[]=[...(f.inn?['II']:[]),...(f.cathedral?['III']:[]),...(f.goods??[]).map(g=>({wine:'🍷',grain:'🌾',cloth:'🧵'}[g]))];
   if(!icons.length)continue;
   const [ax,ay]=featureAnchor(f);
   const x=clamp(ax+8,12,88),y=clamp(ay-9,12,88);
   ctx.save();ctx.translate(x,y);
   ctx.fillStyle=f.inn?'#6c4a24':f.cathedral?'#203f5b':'#743842';
   ctx.strokeStyle='#ffdfa1';ctx.lineWidth=1.5;ctx.beginPath();ctx.roundRect(-8,-6.8,16,13.6,3);ctx.fill();ctx.stroke();
   ctx.fillStyle='#fff5d5';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 8px sans-serif';ctx.fillText(icons.join(''),0,0);
   ctx.restore();
 }
}
export function tileCanvas(tileId:string):HTMLCanvasElement {
  const existing=memo.get(tileId);if(existing)return existing;
  const canvas=document.createElement('canvas');canvas.width=TILE_TEXTURE_SIZE;canvas.height=TILE_TEXTURE_SIZE;
  const ctx=canvas.getContext('2d')!;ctx.scale(TILE_TEXTURE_SIZE/100,TILE_TEXTURE_SIZE/100);
  const def=TILE_DEFS[tileId],random=rng(hash(tileId));
  landscape(ctx,random);
  if(def){
    // Place farms and woodlands in actual field regions; road and city outlines
    // are painted afterwards, exactly from their existing feature definition.
    const fields=def.features.filter(f=>f.kind==='field');
    for(const f of fields){
      const [x,y]=featureAnchor(f),kind=hash(f.id+tileId)%3;
      const fx=clamp(x+(random()-.5)*11,10,90),fy=clamp(y+(random()-.5)*11,10,90);
      if(kind!==2)farm(ctx,fx,fy,8+random()*7,4+random()*5,(random()-.5)*.8,random);
      const gx=clamp(x+(random()<.5?-1:1)*(9+random()*7),5,95),gy=clamp(y+(random()-.5)*17,5,95);
      for(let j=0;j<(kind===2?9:5);j++)tree(ctx,clamp(gx+(random()-.5)*12,2.5,97.5),clamp(gy+(random()-.5)*10,2.5,97.5),.95+random()*2.0,random,j%3);
    }
    const roads=def.features.filter(f=>f.kind==='road');
    const village=hasTerminalVillage(roads);
    roads.forEach(f=>drawRoad(ctx,f,random,village));roadEnds(ctx,roads,random,village);
    def.features.filter(f=>f.kind==='city').forEach(f=>drawCity(ctx,f,random));
    def.features.filter(f=>f.kind==='monastery').forEach(f=>monastery(ctx,f,random));
  }
  drawExpansionIcons(ctx,def);
  // Open road ports remain continuous across tile seams.
  paintBevel(ctx,def,.25,'#fff0be83','#292c1992',.36,.49);
  memo.set(tileId,canvas);return canvas;
}

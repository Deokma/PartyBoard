import type {TileDef} from '../../../../packages/games/tile-kingdom/src/index';

export type XY=[number,number];
type Road=TileDef['features'][number];
export type Curve={start:XY;c1:XY;c2:XY;end:XY};
export const ROAD_MARGIN=6.5;
const inward:XY[]=[[0,1],[-1,0],[0,-1],[1,0]];
const direction=(a:XY,b:XY):XY=>{const x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y)||1;return [x/l,y/l]};
const add=(a:XY,b:XY,d:number):XY=>[a[0]+b[0]*d,a[1]+b[1]*d];
const length=(a:XY,b:XY)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a:XY,b:XY)=>a[0]===b[0]&&a[1]===b[1];
export function portPoint(port:number):XY{
 const a=[17,50,83][port%3]??50;
 return ([[a,0],[100,a],[100-a,100],[0,100-a]] as XY[])[Math.floor(port/3)];
}
const anchor=(f:Road):XY=>[f.anchor[0]*100,f.anchor[1]*100];
export function hasTerminalVillage(roads:Road[]):boolean{return roads.length>=3&&roads.every(f=>f.ports.length===1)}
export function terminalPoint(road:Road,village=false):XY{
 if(!village)return anchor(road);
 // Separate approaches terminate outside the central wayside inn, never in the same point.
 return add([50,50],inward[Math.floor(road.ports[0]/3)],-13.5);
}
/** Each joined road is ONE cubic path, with matching tangents at the tile anchor
 * and port normals perpendicular to the tile edge. Distinct road features never
 * share a route. The village's central landmark makes terminal branches legible.
 */
export function roadCurves(f:Road,village=false):Curve[]{
 const a=anchor(f);
 if(f.ports.length===2){
  const [p,q]=f.ports.map(portPoint),[da,db]=f.ports.map(n=>inward[Math.floor(n/3)]),u=direction(p,a),v=direction(a,q);
  const t=direction([0,0],[u[0]+v[0],u[1]+v[1]]);
  const la=length(p,a),lb=length(a,q);
  return [
   {start:p,c1:add(p,da,Math.min(18,la*.45)),c2:add(a,t,-Math.min(14,la*.37)),end:a},
   {start:a,c1:add(a,t,Math.min(14,lb*.37)),c2:add(q,db,Math.min(18,lb*.45)),end:q}
  ];
 }
 return f.ports.map(n=>{
  const p=portPoint(n),e=terminalPoint(f,village),d=inward[Math.floor(n/3)],l=length(p,e),t=direction(p,e);
  return {start:p,c1:add(p,d,Math.min(18,l*.45)),c2:add(e,t,-Math.min(12,l*.35)),end:e};
 });
}
export function sampleRoad(c:Curve,t:number):{x:number;y:number;dx:number;dy:number}{
 const u=1-t,at=(i:number)=>u*u*u*c.start[i]+3*u*u*t*c.c1[i]+3*u*t*t*c.c2[i]+t*t*t*c.end[i];
 const deriv=(i:number)=>3*u*u*(c.c1[i]-c.start[i])+6*u*t*(c.c2[i]-c.c1[i])+3*t*t*(c.end[i]-c.c2[i]);
 const vx=deriv(0),vy=deriv(1),l=Math.hypot(vx,vy)||1;
 return {x:at(0),y:at(1),dx:-vy/l,dy:vx/l};
}
export function roadPoint(c:Curve,t:number):XY{const {x,y}=sampleRoad(c,t);return [x,y]}
export function roadPath(ctx:CanvasRenderingContext2D,curves:Curve[]){
 ctx.beginPath();let last:XY|null=null;
 for(const p of curves){if(!last||!same(last,p.start))ctx.moveTo(...p.start);ctx.bezierCurveTo(...p.c1,...p.c2,...p.end);last=p.end}
}
export function roadRut(ctx:CanvasRenderingContext2D,curves:Curve[],side:number,width:number,trimEnd=false){
 ctx.beginPath();let last:XY|null=null;
 for(let j=0;j<curves.length;j++){
  const p=curves[j],n=24,cont=last&&same(last,p.start);
  for(let i=0;i<=n;i++){
   const t=i/n*(trimEnd && j===curves.length-1 ? .89 : 1);
   const v=sampleRoad(p,t),x=v.x+v.dx*side*width,y=v.y+v.dy*side*width;
   if(i===0&&!cont)ctx.moveTo(x,y);else ctx.lineTo(x,y)
  }
  last=p.end;
 }
 ctx.stroke();
}
/** The last few texels before a road port fade to a uniform travel surface, so
 * separately textured, even rotated, tiles meet with no colour break. */
export function roadSeam(ctx:CanvasRenderingContext2D,f:Road,curves:Curve[],width:number,color:string){
 for(const n of f.ports){
  const p=portPoint(n),d=inward[Math.floor(n/3)],q=add(p,d,7);
  const gradient=ctx.createLinearGradient(...p,...q);
  gradient.addColorStop(0,color);gradient.addColorStop(.18,color);gradient.addColorStop(1,color+'00');
  roadPath(ctx,curves);ctx.strokeStyle=gradient;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();
 }
}
export type EdgeLine={side:number;a:XY;b:XY};
function edgePoint(side:number,t:number,inset:number):XY{
 return ([[t,inset],[100-inset,t],[100-t,100-inset],[inset,100-t]] as XY[])[side];
}
/** Preserve the printed tile bevel around fields, but never cut through an open road. */
export function bevelSegments(def:TileDef|undefined,inset:number):EdgeLine[]{
 const output:EdgeLine[]=[];
 for(let side=0;side<4;side++){
  const cuts=(def?.features??[]).filter(f=>f.kind==='road').flatMap(f=>f.ports.filter(p=>Math.floor(p/3)===side).map(p=>[17,50,83][p%3])).sort((a,b)=>a-b);
  let t=inset;
  const push=(a:number,b:number)=>{if(b>a)output.push({side,a:edgePoint(side,a,inset),b:edgePoint(side,b,inset)})};
  for(const cut of cuts){push(t,cut-ROAD_MARGIN);t=cut+ROAD_MARGIN}
  push(t,100-inset);
 }
 return output;
}
export function paintBevel(ctx:CanvasRenderingContext2D,def:TileDef|undefined,inset:number,light:string,dark:string,lw:number,dw:number){
 ctx.lineCap='butt';
 for(const {side,a,b} of bevelSegments(def,inset)){const lit=side===0||side===3;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.strokeStyle=lit?light:dark;ctx.lineWidth=lit?lw:dw;ctx.stroke()}
}
/** Corner-only gold markers leave both road ports and city streets unobstructed. */
export function cornerSegments(inset=1.5,reach=12):[XY,XY][]{
 const q=100-inset,p=inset+reach,r=q-reach;
 return [[[p,inset],[inset,inset]],[[inset,inset],[inset,p]],[[r,inset],[q,inset]],[[q,inset],[q,p]],[[q,r],[q,q]],[[q,q],[r,q]],[[p,q],[inset,q]],[[inset,q],[inset,r]]];
}

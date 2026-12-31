import { TILE_DEFS, type TileDef } from '../../../../packages/games/tile-kingdom/src/index';
import { drawExpansionIcons, featureAnchor, rotatePoint } from './art';
import { roadCurves, roadPoint, roadPath, roadRut, roadSeam, sampleRoad, hasTerminalVillage, terminalPoint, paintBevel } from './roads';
import grassUrl from '../art/terrain-grass.webp';
import stoneUrl from '../art/terrain-stone.webp';
import roadUrl from '../art/terrain-road.webp';
import roofUrl from '../art/terrain-roof.webp';

type Feature=TileDef['features'][number];
export type XY=[number,number];
export type MaterialImage='grass'|'stone'|'road'|'roof';
export type MaterialImages=Record<MaterialImage,HTMLImageElement|null>;
export const materialUrls:Record<MaterialImage,string>={grass:grassUrl,stone:stoneUrl,road:roadUrl,roof:roofUrl};
const hash=(str:string)=>{let h=2166136261;for(const c of str)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
function rng(seed:number){return()=>{seed=Math.imul(seed,1664525)+1013904223|0;return(seed>>>0)/4294967296;};}
const cap=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export async function loadMaterialImages():Promise<MaterialImages>{
  const pairs=await Promise.all(Object.entries(materialUrls).map(([name,url])=>new Promise<[string,HTMLImageElement|null]>(resolve=>{
    const i=new Image();i.onload=()=>resolve([name,i]);i.onerror=()=>resolve([name,null]);i.src=url;
  })));
  return Object.fromEntries(pairs) as MaterialImages;
}
function cityPolys(f:Feature):XY[][]{
  const anchor=featureAnchor(f),sides=[...new Set(f.ports.map(n=>Math.floor(n/3)))];
  if(sides.length===4)return [[[0,0],[100,0],[100,100],[0,100]]];
  return sides.map(side=>{
    const [x,y]=rotatePoint(anchor,4-side);
    const p:XY[]=[[0,0],[100,0],[90,7],[79,13],[x+13,y+11],[x+6,y+13],[x-8,y+12],[x-13,y+7],[20,12],[8,7]];
    return p.map(([a,b])=>rotatePoint([cap(a,0,100),cap(b,0,100)],side));
  });
}
function inside(polys:XY[][],x:number,y:number):boolean{
  return polys.some(p=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;});
}
function cityWalls(polys:XY[][]):{a:XY;b:XY}[]{
  const out:{a:XY;b:XY}[]=[];
  for(const p of polys)for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    if(l<1||(a[0]===b[0]&&(a[0]===0||a[0]===100))||(a[1]===b[1]&&(a[1]===0||a[1]===100)))continue;
    let at:number|null=null;
    const add=(start:number,end:number)=>{if(end-start<.8)return;out.push({a:[a[0]+dx*start/l,a[1]+dy*start/l],b:[a[0]+dx*end/l,a[1]+dy*end/l]});};
    for(let d=.55;d<=l+.35;d+=.65){
      const x=a[0]+dx*Math.min(d,l)/l,y=a[1]+dy*Math.min(d,l)/l;
      const exposed=inside(polys,x-dy*.85/l,y+dx*.85/l)!==inside(polys,x+dy*.85/l,y-dx*.85/l);
      if(exposed&&at===null)at=Math.max(0,d-.45);else if(!exposed&&at!==null){add(at,Math.min(l,d-.4));at=null;}
    }
    if(at!==null)add(at,l);
  }
  return out;
}
function pathPolys(ctx:CanvasRenderingContext2D,ps:XY[][]){
  ctx.beginPath();for(const p of ps){ctx.moveTo(...p[0]);p.slice(1).forEach(q=>ctx.lineTo(...q));ctx.closePath();}
}
function brush(ctx:CanvasRenderingContext2D,image:HTMLImageElement|null,fallback:string,scale:number):CanvasPattern|string{
  if(!image)return fallback;
  const pattern=ctx.createPattern(image,'repeat');
  if(!pattern)return fallback;
  pattern.setTransform(new DOMMatrix().scale(scale));
  return pattern;
}
function stonePaving(ctx:CanvasRenderingContext2D,image:HTMLImageElement|null){
  ctx.fillStyle=brush(ctx,image,'#b3a083',.115);ctx.fillRect(0,0,100,100);
}
function farmTexture(ctx:CanvasRenderingContext2D,x:number,z:number,random:()=>number){
  const w=10+random()*11,h=6+random()*6;
  ctx.save();ctx.translate(cap(x,12,88),cap(z,9,91));ctx.rotate((random()-.5)*.8);
  ctx.strokeStyle='#5e6543';ctx.lineWidth=.55;
  ctx.fillStyle='#a48c54';ctx.fillRect(-w/2,-h/2,w,h);ctx.strokeRect(-w/2,-h/2,w,h);
  for(let i=-w/2+.5;i<w/2;i+=1.2){
    ctx.fillStyle='#d3b86e';ctx.fillRect(i,-h/2+.5,.52,h-1);
    ctx.fillStyle='#77643f';ctx.fillRect(i+.45,-h/2+.55,.22,h-1.1);
  }
  ctx.restore();
}
/** The desktop 3D ground is composited from generated material maps and the
 * same exact feature definitions; its edge ports remain shared with 2D. */
export function surfaceFor(tileId:string,maps:MaterialImages,s=512):HTMLCanvasElement{
  const c=document.createElement('canvas');c.width=s;c.height=s;
  const ctx=c.getContext('2d')!;ctx.scale(s/100,s/100);
  const def=TILE_DEFS[tileId],random=rng(hash(tileId+'ground'));
  ctx.fillStyle='#83945a';ctx.fillRect(0,0,100,100);
  if(maps.grass)ctx.drawImage(maps.grass,0,0,100,100);
  // A little tile-to-tile hue change is deliberately subtle at the shared edges.
  ctx.fillStyle=hash(tileId)%2?'#b4a8560a':'#506a3e08';ctx.fillRect(0,0,100,100);
  if(def){
    const cities=def.features.filter(f=>f.kind==='city').map(cityPolys);
    const roads=def.features.filter(f=>f.kind==='road'),village=hasTerminalVillage(roads);
    const allRoads=roads.flatMap(f=>roadCurves(f,village));
    const nearRoad=(x:number,y:number)=>allRoads.some(p=>Array.from({length:13},(_,i)=>roadPoint(p,i/12)).some(([a,b])=>Math.hypot(a-x,b-y)<8));
    for(const f of def.features.filter(f=>f.kind==='field')){
      const [x,y]=featureAnchor(f);
      if(!cities.some(ps=>inside(ps,x,y))&&!nearRoad(x,y)&&(!village||Math.hypot(x-50,y-50)>15)){
        if(random()<.63)farmTexture(ctx,x+(random()-.5)*7,y+(random()-.5)*7,random);
        for(let i=0;i<32;i++){
          const a=cap(x+(random()-.5)*20,1,99),b=cap(y+(random()-.5)*20,1,99);
          ctx.fillStyle=i%3?'#d7c88a50':'#536b3a6a';ctx.fillRect(a,b,.22,.35);
        }
      }
    }
    for(const f of roads){
      const paths=roadCurves(f,village);
      for(const [w,color] of [[10.5,'#4e633b70'],[8.7,'#846c45'],[7.1,brush(ctx,maps.road,'#c0a475',.135)]] as [number,string|CanvasPattern][]){
        roadPath(ctx,paths);ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=color;ctx.stroke();
      }
      ctx.strokeStyle='#876a3b8c';ctx.lineWidth=.24;
      for(const d of [-1,1])roadRut(ctx,paths,d,1.35,f.ports.length===1);
      roadSeam(ctx,f,paths,7.1,'#c0a475');
      if(f.ports.length===1){
        const [x,y]=terminalPoint(f,village);
        ctx.beginPath();ctx.arc(x,y,4.0,0,Math.PI*2);ctx.fillStyle='#84694b';ctx.fill();
        ctx.save();ctx.beginPath();ctx.arc(x,y,3.55,0,Math.PI*2);ctx.clip();stonePaving(ctx,maps.stone);ctx.restore();
      }
    }
    if(village){
      ctx.beginPath();ctx.arc(50,50,8.5,0,Math.PI*2);ctx.fillStyle='#847a57';ctx.fill();
      ctx.save();ctx.beginPath();ctx.arc(50,50,7.85,0,Math.PI*2);ctx.clip();stonePaving(ctx,maps.stone);ctx.restore();
    }
    for(const ps of cities){ctx.save();pathPolys(ctx,ps);ctx.clip();stonePaving(ctx,maps.stone);ctx.fillStyle='#b8aa8026';ctx.fillRect(0,0,100,100);ctx.restore();}
    for(const f of def.features.filter(f=>f.kind==='monastery')){
      const [x,y]=featureAnchor(f);ctx.save();ctx.beginPath();ctx.roundRect(x-13,y-12,26,24,2);ctx.clip();stonePaving(ctx,maps.stone);ctx.restore();
    }
  }
  drawExpansionIcons(ctx,def);
  // Board outlines are interrupted where adjoining roads must join.
  paintBevel(ctx,def,.15,'#e7e0b370','#393d29a0',.3,.3);
  return c;
}
export type PieceKind='masonry'|'roof'|'turret'|'spire'|'wood'|'trunk'|'foliage'|'dark'|'brass'|'banner'|'stone';
export interface Piece {chimney?:boolean;kind:PieceKind;x:number;z:number;y:number;sx:number;sy:number;sz:number;yaw:number;color:string}
const top=.065;
const world=(n:number)=>n/100-.5;
function item(kind:PieceKind,x:number,z:number,base:number,sx:number,sy:number,sz:number,color:string,yaw=0):Piece{
  return {kind,x:world(x),z:world(z),y:base+sy/2,sx,sy,sz,yaw,color};
}
function house(out:Piece[],x:number,z:number,w:number,d:number,h:number,random:()=>number,chapel=false){
  const stone=chapel?'#e1d8be':['#decdb1','#c5b498','#d6c6ab','#c9bea6'][Math.floor(random()*4)];
  const roof=chapel?'#6a7475':['#ed7137','#da5631','#ffae62','#cb5630','#ae4227'][Math.floor(random()*5)];
  out.push(item('masonry',x,z,top,w,h,d,stone));
  out.push(item('roof',x,z,top+h*.96,w*1.2,chapel?.072:.045,d*1.13,roof));
  if(w>.075){
    out.push(item('dark',x,z+d*50+.18,top+.018,w*.15,h*.47,.005,'#5d4b39'));
    out.push(item('dark',x-w*50-.1,z,top+h*.53,.004,h*.20,d*.13,'#5f5545'));
  }
  if(!chapel&&random()<.38)out.push({...item('masonry',x+w*20,z-d*26,top+h+.014,.013,.043,.018,'#a69b83'),chimney:true});
}
function wall(out:Piece[],a:XY,b:XY,h=.105){
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
  if(l<1)return;
  const yaw=-Math.atan2(dz,dx),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
  out.push(item('masonry',x,z,top,l/100+.009,h,.027,'#d7ccb2',yaw));
  out.push(item('masonry',x,z,top+h-.008,l/100+.006,.016,.034,'#e1d2b2',yaw));
  for(let d=2;d<l-1;d+=4.5){
    const px=a[0]+dx*d/l,pz=a[1]+dz*d/l;
    out.push(item('stone',px,pz,top+h+.005,.022,.021,.034,'#e4d8c0',yaw));
  }
}
function tower(out:Piece[],x:number,z:number,h=.16,r=.035,pointed=false){
  out.push(item('turret',x,z,top,r*2,h,r*2,'#d1c6ac'));
  out.push(item('turret',x,z,top+h-.009,r*2.35,.025,r*2.35,'#bdae91'));
  if(pointed)out.push(item('spire',x,z,top+h+.01,r*2.5,.105,r*2.5,'#b6472f'));
  else for(let j=0;j<6;j++){
    const a=j*Math.PI/3,px=x+Math.cos(a)*r*100*.88,pz=z+Math.sin(a)*r*100*.88;
    out.push(item('stone',px,pz,top+h+.016,.02,.026,.016,'#e1d5bc',-a));
  }
}
function tree(out:Piece[],x:number,z:number,r:number,random:()=>number){
  const tall=r*(.8+random()*.45),color=['#327457','#3a8646','#64a03c','#88ad38','#246345'][Math.floor(random()*5)];
  out.push(item('trunk',x,z,top,r*.17,tall*.52,r*.17,'#66543e'));
  out.push(item('foliage',x,z,top+tall*.34,r*.94,tall*.95,r*.85,color));
  const lobe=()=>[(random()-.5)*r*35,(random()-.5)*r*35] as XY;
  for(let k=0;k<2;k++){
    const [a,b]=lobe();out.push(item('foliage',x+a,z+b,top+tall*.36,r*.58,tall*.69,r*.58,k===0?'#519939':'#8cb839'));
  }
}
const modelCache=new Map<string,Piece[]>();
export function miniatureFor(tileId:string):Piece[]{
  const cached=modelCache.get(tileId);if(cached)return cached;
  const out:Piece[]=[],def=TILE_DEFS[tileId],random=rng(hash(tileId+'miniatures'));
  if(!def)return out;
  const cities=def.features.filter(f=>f.kind==='city').map(f=>({f,polys:cityPolys(f)}));
  const roads=def.features.filter(f=>f.kind==='road'),village=hasTerminalVillage(roads);
  const routes=roads.flatMap(f=>roadCurves(f,village)).flatMap(p=>Array.from({length:16},(_,i)=>roadPoint(p,i/15)));
  const monasteries=def.features.filter(f=>f.kind==='monastery').map(featureAnchor);
  const isFree=(x:number,z:number)=>x>6&&x<94&&z>6&&z<94&&!cities.some(c=>inside(c.polys,x,z))&&!routes.some(([a,b])=>Math.hypot(a-x,b-z)<6.8)&&!monasteries.some(([a,b])=>Math.hypot(a-x,b-z)<14)&&(!village||Math.hypot(x-50,z-50)>14);
  for(const c of cities){
    const boundaries=cityWalls(c.polys);
    const towerPositions:XY[]=[];
    for(const seg of boundaries){
      wall(out,seg.a,seg.b,.087+(hash(c.f.id)%3)*.008);
      const dx=seg.b[0]-seg.a[0],dz=seg.b[1]-seg.a[1],l=Math.hypot(dx,dz);
      for(let d=3;d<l-1;d+=16){
        const x=seg.a[0]+dx*d/l,z=seg.a[1]+dz*d/l;
        if(x<4||x>96||z<4||z>96||towerPositions.some(([a,b])=>Math.hypot(a-x,b-z)<7))continue;
        towerPositions.push([x,z]);tower(out,x,z,.122+random()*.045,.026+random()*.005,random()<.24);
      }
    }
    // Houses respect the city silhouette with a four-point interior margin.
    for(let z=6;z<95;z+=13)for(let x=6;x<95;x+=12){
      const a=x+(random()-.5)*3,b=z+(random()-.5)*3;
      if(random()<.14||![[0,0],[-4.5,-4],[4.5,-4],[4.5,4],[-4.5,4]].every(([u,v])=>inside(c.polys,a+u,b+v)))continue;
      if(towerPositions.some(([u,v])=>Math.hypot(a-u,b-v)<6))continue;
      house(out,a,b,.065+random()*.031,.066+random()*.029,.055+random()*.035,random);
    }
    if(c.f.cathedral){
      const [x,z]=featureAnchor(c.f);
      house(out,x,z,.15,.13,.18,random,true);
      for(const dx of [-5,5]){
        out.push(item('masonry',x+dx,z,top,.061,.23,.061,'#e5d7bc'));
        out.push(item('spire',x+dx,z,top+.23,.074,.10,.074,'#375c78'));
      }
    }
    if(c.f.goods?.length){
      const [x,z]=featureAnchor(c.f);
      const color={wine:'#8a3853',grain:'#e2b64b',cloth:'#408b88'}[c.f.goods[0]!];
      out.push(item('wood',x,z,top,.09,.08,.09,color));
      out.push(item('brass',x,z,top+.08,.075,.015,.075,color));
    }
    if(c.f.shields){
      const [x,z]=featureAnchor(c.f);
      tower(out,x,z,.17,.041,true);
      out.push(item('wood',x,z,top+.225,.009,.075,.009,'#6e5635'));
      out.push(item('banner',x+2.1,z,top+.274,.044,.024,.004,'#40728b'));
      out.push(item('brass',x+1.9,z,top+.28,.006,.014,.006,'#e6c876'));
    }
  }
  for(const f of roads)if(f.inn){
    const [x,z]=featureAnchor(f);
    // Keep the new building off the road path, within this tile.
    const candidates:[[number,number],[number,number],[number,number],[number,number]]=[[x+13,z],[x-13,z],[x,z+13],[x,z-13]];
    const spot=candidates.find(([a,b])=>isFree(a,b));
    if(spot){house(out,spot[0],spot[1],.11,.095,.09,random);out.push(item('banner',spot[0],spot[1],top+.13,.045,.045,.009,'#b67a38'));}
  }
  for(const [x,z] of monasteries){
    house(out,x,z,.18,.16,.13,random,true);
    house(out,x-7.5,z+2,.065,.11,.08,random,true);
    out.push(item('masonry',x,z-5.8,top,.062,.22,.062,'#e5d7bc'));
    out.push(item('spire',x,z-5.8,top+.22,.076,.11,.076,'#617170'));
    out.push(item('brass',x,z-5.8,top+.32,.009,.046,.009,'#c3a45c'));
    out.push(item('brass',x,z-5.8,top+.343,.033,.007,.008,'#c3a45c'));
    out.push(item('dark',x,z-2.6,top+.14,.016,.025,.005,'#535341'));
  }
  // Wayside settlements read as a shared destination, not a joined road.
  // Bollards mark the threshold of each separate scoring feature.
  for(const f of roads)if(f.ports.length===1){
    const [x,z]=terminalPoint(f,village),q=sampleRoad(roadCurves(f,village)[0],1);
    for(const side of [-1,1]){
      const bx=x+q.dx*side*3.1,bz=z+q.dy*side*3.1;
      out.push(item('stone',bx,bz,top,.014,.028,.014,'#dfcfab'));
      out.push(item('stone',bx,bz,top+.025,.018,.009,.018,'#e5d7b6'));
    }
  }
  if(village){
    house(out,50,48.4,.102,.089,.073,random);
    out.push(item('turret',50,55.3,top,.031,.023,.031,'#b3a68a'));
    out.push(item('turret',50,55.3,top+.022,.022,.005,.022,'#7c9786'));
  }

  const treeSpots:XY[]=[];
  for(const f of def.features.filter(f=>f.kind==='field')){
    const [x,z]=featureAnchor(f),count=5+(hash(f.id+tileId)%4);
    let placed=0;
    for(let k=0;k<40&&placed<count;k++){
      const a=cap(x+(random()-.5)*35,6,94),b=cap(z+(random()-.5)*29,6,94);
      if(!isFree(a,b)||treeSpots.some(([u,v])=>Math.hypot(a-u,b-v)<5.4)||Math.hypot(a-x,b-z)<5)continue;
      treeSpots.push([a,b]);tree(out,a,b,.065+random()*.052,random);placed++;
    }
  }
  modelCache.set(tileId,out);return out;
}

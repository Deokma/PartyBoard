import {describe,it,expect} from 'vitest';
import {TILE_DEFS,featureComponents} from '../../../../packages/games/tile-kingdom/src/index';
import {bevelSegments,cornerSegments,roadCurves,roadPoint,sampleRoad,portPoint,terminalPoint,hasTerminalVillage,ROAD_MARGIN,type Curve,type XY} from './roads';
import {rotatePoint} from './art';
const roads=(id:string)=>TILE_DEFS[id].features.filter(f=>f.kind==='road');
const equal=(a:XY,b:XY)=>Math.hypot(a[0]-b[0],a[1]-b[1])<1e-8;
const norm=([x,y]:XY):XY=>{const l=Math.hypot(x,y);return [x/l,y/l]};
const tangent=(c:Curve,t:0|1):XY=>{const n=sampleRoad(c,t);return [n.dy,-n.dx]};
const insideNormal:XY[]=[[0,1],[-1,0],[0,-1],[1,0]];
describe('Road rendering geometry',()=>{
 it('starts and ends exactly at every feature port, with perpendicular tangents and shared anchor',()=>{
  for(const id of Object.keys(TILE_DEFS)){
   const rs=roads(id);
   for(const f of rs){
    const paths=roadCurves(f,hasTerminalVillage(rs));
    expect(equal(paths[0].start,portPoint(f.ports[0]))).toBe(true);
    expect(equal(tangent(paths[0],0),insideNormal[Math.floor(f.ports[0]/3)])).toBe(true);
    if(f.ports.length===2){
     const q=paths[paths.length-1],port=f.ports[1],n=insideNormal[Math.floor(port/3)];
     expect(equal(q.end,portPoint(port))).toBe(true);
     expect(equal(tangent(q,1),[-n[0],-n[1]])).toBe(true);
     expect(equal(paths[0].end,q.start)).toBe(true);
     expect(equal(paths[0].end,[f.anchor[0]*100,f.anchor[1]*100])).toBe(true);
     expect(equal(tangent(paths[0],1),tangent(q,0))).toBe(true);
    }
   }
  }
 });
 it('joins start tile to rotated straight road with matching edge center and tangent',()=>{
  const end=roadCurves(roads('start')[0])[0],straight=roadCurves(roads('straight')[0]);
  // The straight tile's south edge rotates onto west and meets the start's east.
  const a=roadPoint(end,0),b=rotatePoint(roadPoint(straight[1],1),1);
  expect(equal(a,[b[0]+100,b[1]])).toBe(true);
  const aDir=tangent(end,0),origin=rotatePoint([0,0],1),bDir=rotatePoint(tangent(straight[1],1),1);
  expect(equal(aDir,norm([bDir[0]-origin[0],bDir[1]-origin[1]]))).toBe(true);
 });
 it('never draws the printed border through open road ports or gold selection markers at edge centers',()=>{
  for(const def of Object.values(TILE_DEFS))for(const f of def.features.filter(f=>f.kind==='road'))for(const p of f.ports){
   const side=Math.floor(p/3),[x,y]=portPoint(p),dim=side%2?1:0,c=dim?y:x;
   const segments=bevelSegments(def,.25).filter(s=>s.side===side);
   expect(segments).toHaveLength(2);
   for(const {a,b} of segments)expect(Math.min(Math.abs(a[dim]-c),Math.abs(b[dim]-c))).toBeGreaterThanOrEqual(ROAD_MARGIN-1e-8);
  }
  for(const [a,b] of cornerSegments())for(const p of [a,b])expect(Math.min(Math.abs(p[0]-50),Math.abs(p[1]-50))).toBeGreaterThan(30);
 });
 it('maintains distinct endpoints around the inn on both junction and crossroads tiles',()=>{
  for(const id of ['junction','crossroads']){
   const rs=roads(id),v=hasTerminalVillage(rs);
   expect(v).toBe(true);const ends=rs.map(f=>terminalPoint(f,v));
   expect(new Set(ends.map(p=>p.join(','))).size).toBe(rs.length);
   for(let i=0;i<rs.length;i++){
    const [curve]=roadCurves(rs[i],v);expect(equal(curve.end,ends[i])).toBe(true);
    expect(Math.hypot(curve.end[0]-50,curve.end[1]-50)).toBeCloseTo(13.5);
    for(let j=i+1;j<rs.length;j++)expect(Math.hypot(ends[i][0]-ends[j][0],ends[i][1]-ends[j][1])).toBeGreaterThan(15);
   }
   expect(featureComponents([{tileId:id,x:0,y:0,rotation:0}]).filter(c=>c.kind==='road')).toHaveLength(rs.length);
  }
 });
});

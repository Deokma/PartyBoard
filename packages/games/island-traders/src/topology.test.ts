import {describe,it,expect} from 'vitest';
import {createIsland,worldPoint,RESOURCES} from './topology';
describe('Island Traders integer hex topology',()=>{
 it('forms a connected radius-2 island with exact corners and shared sides',()=>{const b=createIsland(()=>.5);expect(b.tiles).toHaveLength(19);expect(Object.keys(b.vertices)).toHaveLength(54);expect(Object.keys(b.edges)).toHaveLength(72);expect(Object.values(b.edges).filter(e=>e.tiles.length===1)).toHaveLength(30);expect(Object.values(b.edges).every(e=>e.tiles.length===1||e.tiles.length===2)).toBe(true);for(const e of Object.values(b.edges)){const a=b.vertices[e.a],z=b.vertices[e.b];expect(a.neighbors).toContain(z.id);expect(z.neighbors).toContain(a.id);const p=worldPoint(a),q=worldPoint(z);expect(Math.hypot(p.x-q.x,p.y-q.y)).toBeCloseTo(1,7);}const seen=new Set<string>(),queue=[Object.keys(b.vertices)[0]];while(queue.length){const id=queue.pop()!;if(seen.has(id))continue;seen.add(id);queue.push(...b.vertices[id].neighbors)}expect(seen.size).toBe(54)});
 it('distributes five resources, one lagoon, exact dice labels and nonadjacent high yields',()=>{for(let i=0;i<80;i++){const b=createIsland();expect(b.tiles.filter(t=>t.terrain==='lagoon')).toHaveLength(1);const resources=Object.fromEntries(RESOURCES.map(r=>[r,b.tiles.filter(t=>t.terrain===r).length]));expect(resources).toEqual({wood:4,clay:3,grain:4,wool:4,ore:3});expect(b.tiles.filter(t=>t.number!==null).map(t=>t.number).sort((a,b)=>a!-b!)).toEqual([2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12]);for(const e of Object.values(b.edges)){if(e.tiles.length===2){const [a,z]=e.tiles.map(id=>b.tiles.find(t=>t.id===id)!);expect([6,8].includes(a.number??0)&&[6,8].includes(z.number??0)).toBe(false)}}}});
 it('expands to 37 terrain hexes for large rooms with valid balanced labels and non-adjacent hot tiles',()=>{
  for(let i=0;i<80;i++){
   const b=createIsland(Math.random,3);
   expect(b.tiles).toHaveLength(37);
   expect(b.tiles.filter(t=>t.terrain==='lagoon')).toHaveLength(1);
   const hot=b.tiles.filter(t=>t.number===6||t.number===8);
   expect(hot).toHaveLength(8);
   for(const t of b.tiles.filter(t=>t.terrain!=='lagoon')) expect(Number.isInteger(t.number)).toBe(true);
   for(const e of Object.values(b.edges))if(e.tiles.length===2)expect(e.tiles.every(id=>hot.some(t=>t.id===id))).toBe(false);
  }
 });
});

import {describe,expect,it} from 'vitest';
import {valleyRoad} from './Valley';

const original=(z:number)=>8-(z-3)*.43+2.35*Math.sin((z-3)*.54);
describe('castle road',()=>{
 it('runs straight through the center of the gate and bends only toward the existing road',()=>{
  for(let z=3;z<=4.6;z+=.1)expect(valleyRoad(z)).toBe(8);
  let prev=8;
  for(let z=4.6;z<=10.4;z+=.02){
   const x=valleyRoad(z);
   expect(x).toBeLessThanOrEqual(prev+1e-8);
   prev=x;
  }
 });
 it('joins the original road with matching slope at both ends',()=>{
  const delta=1e-5;
  for(const z of [4.6,10.4]){
   const before=(valleyRoad(z)-valleyRoad(z-delta))/delta,after=(valleyRoad(z+delta)-valleyRoad(z))/delta;
   expect(before).toBeCloseTo(after,4);
  }
  for(let z=10.4;z<=25.4;z+=.1)expect(valleyRoad(z)).toBe(original(z));
 });
});

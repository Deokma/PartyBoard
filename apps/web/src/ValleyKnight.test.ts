import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {createKnight} from './ValleyKnight';

describe('valley mounted knight',()=>{
 it('starts at the gate and follows the road and terrain with a gallop',()=>{
  const scene=new T.Scene(),hill=(x:number,z:number)=>.2*x+.03*z,road=(z:number)=>8+Math.sin(z);
  const tick=createKnight(scene,hill,road),rider=scene.getObjectByName('valley-mounted-knight')!;
  tick(0);expect(rider.visible).toBe(true);expect(rider.position.x).toBe(8);expect(rider.position.z).toBeCloseTo(3.45);
  tick(2);expect(rider.position.z).toBeCloseTo(9.15);expect(rider.position.x).toBeCloseTo(road(rider.position.z));
  expect(rider.position.y).toBeCloseTo(hill(rider.position.x,rider.position.z)+.1);
  const pose=()=>{const result:number[]=[];rider.traverse(o=>result.push(o.rotation.x));return result};
  const first=pose();tick(2.12);expect(pose()).not.toEqual(first);
  expect(rider.position.z).toBeGreaterThan(9.15);
 });
 it('hides offscreen before restarting, and stays in a static pose for reduced motion',()=>{
  const scene=new T.Scene(),tick=createKnight(scene,()=>0,()=>8);
  const rider=scene.getObjectByName('valley-mounted-knight')!;
  tick(9.5);expect(rider.visible).toBe(false);
  tick(12.1);expect(rider.visible).toBe(true);expect(rider.position.z).toBeLessThan(5);
  tick(2,true);const start=rider.position.clone();tick(6,true);expect(rider.position.equals(start)).toBe(true);
 });
});

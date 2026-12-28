import {describe,expect,it} from 'vitest';
import {sampleServerClock,secondsRemaining} from './serverClock';

const serverTime=1_800_000_000_000;
const deadline=serverTime+60_000;

describe('server clock',()=>{
  it('displays identical remaining time on fast and slow devices',()=>{
    const host=sampleServerClock(serverTime,2300,serverTime+120_000);
    const phone=sampleServerClock(serverTime,180,serverTime-180_000);
    expect(secondsRemaining(deadline,host,2300)).toBe(60);
    expect(secondsRemaining(deadline,phone,180)).toBe(60);
    expect(secondsRemaining(deadline,host,7300)).toBe(55);
    expect(secondsRemaining(deadline,phone,5180)).toBe(55);
  });

  it('ticks on the monotonic browser clock without rerunning wall-clock arithmetic',()=>{
    const anchor=sampleServerClock(serverTime,1000,serverTime+86_400_000);
    expect(secondsRemaining(deadline,anchor,11_001)).toBe(50);
    expect(secondsRemaining(deadline,anchor,61_001)).toBe(0);
    expect(secondsRemaining(null,anchor,61_001)).toBe(0);
  });

  it('uses the new sample upon reconnect and ignores later device offset changes',()=>{
    const first=sampleServerClock(serverTime,900,serverTime+60_000);
    expect(secondsRemaining(deadline,first,30_900)).toBe(30);
    const restored=sampleServerClock(serverTime+45_000,1000,serverTime-600_000);
    expect(secondsRemaining(deadline,restored,1000)).toBe(15);
    expect(secondsRemaining(deadline,restored,6000)).toBe(10);
  });

  it('preserves fallback to legacy local time if no usable server sample exists',()=>{
    for(const invalid of [undefined,null,'not-a-clock',NaN,Infinity]){
      const fallback=sampleServerClock(invalid,100,serverTime+20_000);
      expect(secondsRemaining(deadline,fallback,100)).toBe(40);
      expect(secondsRemaining(deadline,fallback,5100)).toBe(35);
    }
  });
});

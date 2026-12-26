import {describe,it,expect} from 'vitest';
import {parseClientMessage} from './index';
describe('wire protocol',()=>{
  it('accepts versioned authenticated messages',()=>expect(parseClientMessage({v:1,type:'AUTH',token:'session'})).toEqual({v:1,type:'AUTH',token:'session'}));
  it('validates placement',()=>{expect(parseClientMessage({v:1,type:'ACTION',id:'1',revision:4,action:{type:'PLACE_TILE',x:-3,y:2,rotation:3}}).type).toBe('ACTION');expect(()=>parseClientMessage({v:1,type:'ACTION',id:'1',revision:4,action:{type:'PLACE_TILE',x:0,y:0,rotation:4}})).toThrow()});
  it('rejects forged arbitrary actions and bad settings',()=>{for(const action of [{type:'SCORE',score:999},{type:'SETTINGS',timerSeconds:-1},{type:'PLACE_TILE',x:0,y:1.5,rotation:1}])expect(()=>parseClientMessage({v:1,type:'ACTION',id:'1',revision:0,action})).toThrow()});
  it('rejects missing and malformed inputs',()=>{for(const m of [null,[],{}, {v:2,type:'AUTH',token:'a'},{v:1,type:'ACTION',id:'x',revision:-1,action:{type:'END_TURN'}}])expect(()=>parseClientMessage(m)).toThrow()});
});

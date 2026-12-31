import {describe,it,expect} from 'vitest';
import {encounterOptions,encounterLog} from './dungeonEncounters';
import type {Card,EncounterId,PublicDungeon} from '../../../packages/games/loot-betrayal/src/index';
type Encounter=NonNullable<PublicDungeon['encounter']>;
const card:Card={id:'private',kind:'boost',name:'Секрет',en:'Secret',power:2,icon:''};
function encounter(id:EncounterId):Encounter{return {id,name:'Событие',en:'Event',canRisk:true,forgeItem:undefined}}
describe('dungeon encounter presentation',()=>{
 it('describes both outcomes in RU and EN for every event',()=>{
  for(const id of ['forge','chest','trader','sanctuary'] as EncounterId[]){
   for(const ru of [true,false]){
    const options=encounterOptions(encounter(id),ru);
    expect(options.safe.effect.length).toBeGreaterThan(5);
    expect(options.risk.effect.length).toBeGreaterThan(5);
    expect(options.safe.title).not.toBe(options.risk.title);
    expect(encounterLog('encounter_'+id+'_safe',ru)).not.toBe(encounterLog('encounter_'+id+'_risk',ru));
   }
  }
 });
 it('only names a private trade card if its owner provided one',()=>{
  expect(encounterOptions(encounter('trader'),false).risk.effect).not.toContain('Secret');
  expect(encounterOptions(encounter('trader'),false,card).risk.effect).toContain('Secret');
  expect(encounterOptions(encounter('trader'),true,card).risk.effect).toContain('Секрет');
 });
});
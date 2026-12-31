import type {Card,Monster,GearAbility,CardEffect,MonsterAbility,TrapAbility,GearSlot} from './cards';
export type Ability=GearAbility|CardEffect|MonsterAbility|TrapAbility;
export type Fighter={level:number;gear:Card[]};
export type CombatNumbers={heroPower:number;monsterPower:number};
const has=(p:Fighter,slot:GearSlot)=>p.gear.some(c=>c.slot===slot);
export function gearPower(p:Fighter,monster?:Monster){
 return p.level+p.gear.reduce((n,c)=>n+c.power+abilityBonus(p,c,monster),0);
}
export function abilityBonus(p:Fighter,card:Card,monster?:Monster):number{
 switch(card.ability){
  case 'pairArmor':return has(p,'armor')?1:0;
  case 'pairHead':return has(p,'head')?1:0;
  case 'pairBoots':return has(p,'boots')?1:0;
  case 'novice':return p.level<=3?2:0;
  case 'veteran':return p.level>=4?2:0;
  case 'undeadHunter':return monster?.icon==='skull'?3:0;
  case 'dragonHunter':return monster?.icon==='dragon'||monster?.icon==='demon'?3:0;
  default:return 0;
 }
}
export function monsterBonus(p:Fighter,m:Monster){
 return m.ability==='unarmored'&&!has(p,'armor')?2:m.ability==='unhelmed'&&!has(p,'head')?2:m.ability==='fury'&&p.level>=4?3:0;
}
/** Effects use power immediately before play. Caps keep both sides at least one. */
export function cardImpact(c:CombatNumbers,card:Card){
 let hero=card.kind==='boost'||card.kind==='aid'?card.power:0,monster=card.kind==='hex'?card.power:0;
 if(card.effect==='weaken'&&(card.kind==='boost'||card.kind==='aid'))monster=-Math.min(2,c.monsterPower-1);
 if(card.effect==='comeback'&&(card.kind==='boost'||card.kind==='aid')&&c.heroPower<=c.monsterPower)hero+=2;
 if(card.effect==='sap'&&card.kind==='hex')hero=-Math.min(2,c.heroPower-1);
 return {hero,monster};
}
export function protects(p:Fighter,kind:'level'|'hand'|'gear'){
 return p.gear.some(c=>kind==='level'?(c.trait==='scout'||c.ability==='wardLevel'):kind==='hand'?(c.trait==='packer'||c.ability==='wardHand'):(c.trait==='guardian'||c.ability==='wardGear'));
}
export function hasTreasureSense(p:Fighter){return p.gear.some(c=>c.ability==='treasureSense'||c.trait==='merchant')}
export const abilityText:Record<Ability,[string,string]> = {
 pairArmor:['+1 сила с надетой бронёй','+1 power when armor is equipped'],
 pairHead:['+1 сила с головным убором','+1 power when headgear is equipped'],
 pairBoots:['+1 сила с обувью','+1 power when footwear is equipped'],
 novice:['+2 сила на уровнях 1–3','+2 power at levels 1–3'],
 veteran:['+2 сила с 4 уровня','+2 power at level 4 or higher'],
 undeadHunter:['+3 сила против скелетов','+3 power against skeletons'],
 dragonHunter:['+3 сила против драконов и демонов','+3 power against dragons and demons'],
 treasureSense:['+1 карта из клада (не суммируется)','+1 treasure card (does not stack)'],
 wardLevel:['Защищает от потери уровня в ловушках','Protects against level-loss traps'],
 wardHand:['Защищает руку от ловушек','Protects your hand against traps'],
 wardGear:['Защищает снаряжение от ловушек','Protects your gear against traps'],
 draw:['Сразу возьмите 1 карту','Immediately draw 1 card'],
 discard:['Герой сбрасывает старейшую карту','Hero discards their oldest card'],
 weaken:['Монстр теряет до 2 силы','Monster loses up to 2 power'],
 comeback:['Ещё +2 силы, если герой не впереди','Extra +2 power if the hero is not ahead'],
 guard:['Защищает от потери уровня при поражении (однажды за бой)','Prevents level loss on defeat (once per fight)'],
 salvage:['Отступление принесёт ещё 1 карту','Retreat grants 1 extra card'],
 plunder:['При победе сражающийся герой получает +1 карту добычи','On victory the fighting hero draws +1 loot card'],
 sap:['Герой теряет до 2 силы','Hero loses up to 2 power'],
 tax:['Добыча героя за победу меньше на 1 (минимум 1)','Hero wins 1 fewer loot card (minimum 1)'],
 doubleAid:['Если герой победит, вы (помощник) получите 2 карты вместо 1','If the hero wins, you (the helper) get 2 cards instead of 1'],
 unarmored:['+2 силы против героя без брони','+2 power against a hero without armor'],
 unhelmed:['+2 силы против героя без головного убора','+2 power against a hero without headgear'],
 fury:['+3 силы против героя уровня 4+','+3 power against a level 4+ hero'],
 rich:['При победе сражающийся герой получает +1 карту добычи','On victory the fighting hero draws +1 loot card'],
 costly:['При поражении герой сбрасывает старейшую карту','On defeat the hero discards their oldest card'],
 shatter:['При поражении герой теряет слабейшее снаряжение (кроме роли)','On defeat the hero loses their weakest equipment (excluding role)'],
 relentless:['При отступлении обычной карты не будет','Retreat grants no standard card'],
 loadedPocket:['Теряете 2 карты с полной рукой (4+), иначе 1','Lose 2 cards with 4+ in hand, otherwise 1'],
 looseDebris:['Если нет снаряжения, теряете 1 карту','If you have no equipment, lose 1 hand card instead'],
 lowFloor:['На 1 уровне вместо уровня теряете 1 карту','At level 1, lose one hand card instead of a level'],
 audit:['Теряете 2 карты только при 4+ картах в руке','Lose 2 cards only if you have 4+ in hand'],
 corrode:['Теряете самый сильный предмет, кроме роли','Lose your strongest item, excluding role'],
};
export function describeAbility(ability:Ability|undefined,ru:boolean){return ability?abilityText[ability]?.[ru?0:1]:undefined}

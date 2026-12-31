import {cardImpact,gearPower} from '../../../packages/games/loot-betrayal/src/abilities';
import type {Card, PublicDungeon} from '../../../packages/games/loot-betrayal/src/index';

type Hero = PublicDungeon['players'][number];
type Combat = NonNullable<PublicDungeon['combat']>;

/** A snapshot only. Other responders can still change either side. */
export function battleOutlook(combat:Combat, card?:Card){
  const impact=card?cardImpact(combat,card):{hero:0,monster:0};
  const hero=Math.max(1,combat.heroPower+impact.hero),monster=Math.max(1,combat.monsterPower+impact.monster);
  return {hero, monster, winning:hero>monster, needed:Math.max(0,monster+1-hero)};
}

export function gearOutlook(hero:Hero,card:Card){
  const replaced=hero.gear.find(c=>c.slot===card.slot);
  const power=gearPower({level:hero.level,gear:[...hero.gear.filter(c=>c.slot!==card.slot),card]});
  return {replaced,delta:power-hero.power,power};
}

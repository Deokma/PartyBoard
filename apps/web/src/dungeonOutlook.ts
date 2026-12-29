import type {Card, PublicDungeon} from '../../../packages/games/loot-betrayal/src/index';

type Hero = PublicDungeon['players'][number];
type Combat = NonNullable<PublicDungeon['combat']>;

/** A snapshot only. Other responders can still change either side. */
export function battleOutlook(combat:Combat, card?:Card){
  const hero=combat.heroPower + (card?.kind==='boost'||card?.kind==='aid' ? card.power : 0);
  const monster=combat.monsterPower + (card?.kind==='hex' ? card.power : 0);
  return {hero, monster, winning:hero>monster, needed:Math.max(0,monster+1-hero)};
}

export function gearOutlook(hero:Hero,card:Card){
  const replaced=hero.gear.find(c=>c.slot===card.slot);
  const delta=card.power-(replaced?.power??0);
  return {replaced,delta,power:hero.power+delta};
}

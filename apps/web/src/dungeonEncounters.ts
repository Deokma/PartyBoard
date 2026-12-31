import type {Card,EncounterId,PublicDungeon} from '../../../packages/games/loot-betrayal/src/index';
import type {ArtKey} from './DungeonIllustrations';
type Encounter=NonNullable<PublicDungeon['encounter']>;
export const encounterArt:Record<EncounterId,ArtKey>={forge:'helmet',chest:'treasure',trader:'skull',sanctuary:'help'};
export function encounterOptions(e:Encounter,ru:boolean,oldest?:Card){
 const item=e.forgeItem?(ru?e.forgeItem.name:e.forgeItem.en)+' (+'+e.forgeItem.power+')':(ru?'предмет':'an item');
 const card=oldest?(ru?oldest.name:oldest.en):(ru?'самая старая карта':'the oldest card');
 switch(e.id){
  case 'forge':return {
   intro:ru?'Кузнец предлагает обменять ваше самое слабое снаряжение.':'The smith offers to exchange your weakest equipment.',
   safe:{title:ru?'Сохранить снаряжение':'Keep my gear',effect:ru?'Взять 1 карту.':'Draw 1 card.'},
   risk:{title:ru?'Разобрать предмет':'Salvage equipment',effect:(ru?'Отдать: ':'Give up: ')+item+(ru?' · взять 3 карты.':' · draw 3 cards.')},
   unavailable:ru?'Нет экипированных предметов.':'No equipped items.'};
  case 'chest':return {
   intro:ru?'Волшебная печать требует частицу вашей силы.':'The magic seal demands some of your strength.',
   safe:{title:ru?'Взять мелочь':'Take loose loot',effect:ru?'Взять 1 карту, уровень сохранится.':'Draw 1 card and keep your level.'},
   risk:{title:ru?'Сломать печать':'Break the seal',effect:ru?'Потерять 1 уровень, взять 3 карты.':'Lose 1 level and draw 3 cards.'},
   unavailable:ru?'Нужно быть хотя бы 2 уровня.':'Requires level 2 or higher.'};
  case 'trader':return {
   intro:ru?'Призрак предлагает обмен без золота.':'A ghost offers a trade without gold.',
   safe:{title:ru?'Оставить карты':'Keep my cards',effect:ru?'Ничего не отдавать и не брать.':'Keep your hand unchanged.'},
   risk:{title:ru?'Обменять карту':'Trade a card',effect:(ru?'Сбросить: ':'Discard: ')+card+(ru?' · взять 2 карты.':' · draw 2 cards.')},
   unavailable:ru?'Нужно иметь хотя бы 1 карту в руке.':'Requires at least one card in hand.'};
  case 'sanctuary':return {
   intro:ru?'В тайнике хватает припасов для героев. Поделиться?':'The refuge has supplies for the heroes. Share them?',
   safe:{title:ru?'Забрать припасы':'Take supplies',effect:ru?'Взять 2 карты себе.':'Draw 2 cards for yourself.'},
   risk:{title:ru?'Поделиться со всеми':'Share with everyone',effect:ru?'Каждый герой, включая вас, берёт по 1 карте.':'Each hero, including you, draws 1 card.'},
   unavailable:''};
 }
}
export function encounterLog(key:string,ru:boolean){
 const labels:Record<string,[string,string]>={
  encounter:['Событие','Door event'],encounter_forge_safe:['Сохранил снаряжение','Kept equipment'],encounter_forge_risk:['Разобрал предмет','Salvaged equipment'],
  encounter_chest_safe:['Сохранил уровень','Kept level'],encounter_chest_risk:['Пожертвовал уровнем','Sacrificed a level'],
  encounter_trader_safe:['Отказался от обмена','Declined trade'],encounter_trader_risk:['Обменял карту','Traded card'],
  encounter_sanctuary_safe:['Забрал припасы','Took supplies'],encounter_sanctuary_risk:['Поделился припасами','Shared supplies']
 };
 return labels[key]?.[ru?0:1]??(ru?'Событие':'Event');
}
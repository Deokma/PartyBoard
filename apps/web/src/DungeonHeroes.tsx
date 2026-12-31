import {DUNGEON_HEROES,type DungeonHero,type Player} from '../../../packages/protocol/src/index';
import {hex} from '../../../packages/ui/src/index';
import {useArtwork} from './useArtwork';
import knight from './art/dungeon-paintings/knight.webp';
import {useEffect,useState,type CSSProperties} from 'react';
import './dungeon-heroes.css';
const portraits=import.meta.glob<string>('./art/dungeon-heroes/*.webp',{eager:true,query:'?url',import:'default'});
export const heroNames:Record<DungeonHero,[string,string]>={knight:['Рыцарь','Knight'],ranger:['Следопыт','Ranger'],mage:['Маг','Mage'],alchemist:['Алхимик','Alchemist'],bard:['Бард','Bard'],rogue:['Плут','Rogue'],paladin:['Паладин','Paladin'],barbarian:['Варвар','Barbarian'],cleric:['Жрец','Cleric'],dwarf:['Гном','Dwarf'],druid:['Друид','Druid'],pirate:['Пират','Pirate']};
export function heroArtwork(hero:DungeonHero){return portraits['./art/dungeon-heroes/'+hero+'.webp']??knight}
export function DungeonHeroPortrait({hero='knight',className='',color}:{hero?:DungeonHero;className?:string;color?:string}){
 const {src,onError}=useArtwork(heroArtwork(hero),knight);
 return <img className={'dungeon-hero-portrait '+className} data-dungeon-hero={hero} src={src} onError={onError} alt="" aria-hidden="true" decoding="async" style={color?{'--hero-color':hex(color)} as CSSProperties:undefined}/>;
}
export function HeroPicker({players,me,ru,available,select}:{players:Player[];me:Player;ru:boolean;available:boolean;select:(hero:DungeonHero)=>void}){
 const [expanded,setExpanded]=useState(false);
 const chosen=me.dungeonHero??'knight';
 useEffect(()=>{setExpanded(false)},[chosen]);
 return <section className="hero-picker" data-testid="dungeon-hero-picker">
  <h3>{ru?'Выбери героя (внешность)':'Choose your hero (appearance)'}</h3>
  <div className="hero-picker-preview" data-testid="dungeon-hero-preview">
   <DungeonHeroPortrait hero={chosen} color={me.color}/><div><small>{ru?'Выбран':'Selected'}</small><strong>{heroNames[chosen][ru?0:1]}</strong></div>
   <button type="button" className="secondary hero-picker-toggle" data-testid="dungeon-hero-toggle" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{expanded?(ru?'Свернуть':'Close'):(ru?'Выбрать':'Choose')}</button>
  </div>
  <p>{ru?'Только внешность. Сила и роль не меняются.':'Appearance only. Power and role are unchanged.'}</p>
  {expanded&&<><p>{ru?'Выбор доступен в лобби до старта. Смена сбрасывает готовность.':'Choose before the game starts. Changing clears ready status.'}</p><div className="hero-picker-grid">{DUNGEON_HEROES.map(hero=>{
   const owner=players.find(p=>p.dungeonHero===hero),selected=me.dungeonHero===hero,taken=!!owner&&!selected;
   return <button type="button" className={'hero-picker-choice'+(selected?' selected':'')+(taken?' taken':'')} data-testid={'dungeon-hero-'+hero} key={hero} aria-pressed={selected} title={taken?owner.nickname:heroNames[hero][ru?0:1]} disabled={!available||taken} onClick={()=>{if(!selected)select(hero)}}>
    <DungeonHeroPortrait hero={hero} color={owner?.color}/><strong>{heroNames[hero][ru?0:1]}</strong>{selected?<small>{ru?'Вы':'You'}</small>:taken?<small>{owner.nickname}</small>:<small>{ru?'Свободен':'Available'}</small>}
   </button>
  })}</div></>}
 </section>;
}

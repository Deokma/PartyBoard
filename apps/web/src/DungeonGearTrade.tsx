import {useState} from 'react';
import {swapGearDelta,type Card,type PublicDungeon} from '../../../packages/games/loot-betrayal/src/index';
import {describeAbility} from '../../../packages/games/loot-betrayal/src/abilities';
import {DungeonIllustration,artKeyForCard} from './DungeonIllustrations';
import type {RoomAction} from './network';
import './dungeon-trade.css';
type Hero=PublicDungeon['players'][number];
type Props={g:PublicDungeon;me?:Hero;ru:boolean;playerName:(id?:string)=>string;available:boolean;send?:(a:RoomAction)=>boolean};
type Pair={target:string;give:Card;want:Card;fromDelta:number;toDelta:number};
const roleText={scout:['Защита уровня','Level ward'],guardian:['Защита снаряжения','Gear ward'],merchant:['Клад +1','Loot +1'],packer:['Защита руки','Hand ward']};
function Item({card,delta,ru,label,receiver}:{card:Card;delta:number;ru:boolean;label:string;receiver:string}){
 const detail=describeAbility(card.ability??card.effect,ru)??(card.trait?roleText[card.trait][ru?0:1]:undefined);
 return <div className="gear-trade-item" data-card-id={card.id}><small>{label}</small><DungeonIllustration kind={artKeyForCard(card)} identity={{family:'hand',name:card.en}}/><strong>{ru?card.name:card.en} (+{card.power})</strong>{detail&&<small>{detail}</small>}<b className={delta<0?'negative':''}>{ru?'Сила ':'Power of '}{receiver}: {delta>0?'+':''}{delta}</b></div>;
}
function PairView({give,want,fromDelta,toDelta,ru,from,to}:{give:Card;want:Card;fromDelta:number;toDelta:number;ru:boolean;from:string;to:string}){
 // Receiving the other item changes each hero's power; arrows make direction unambiguous.
 return <div className="gear-trade-items"><Item card={give} delta={toDelta} ru={ru} label={from+' → '+to} receiver={to}/><span aria-hidden="true">⇄</span><Item card={want} delta={fromDelta} ru={ru} label={to+' → '+from} receiver={from}/></div>
}
export function DungeonGearTrade({g,me,ru,playerName,available,send}:Props){
 const [expanded,setExpanded]=useState(false),[selected,setSelected]=useState('');
 const pending=g.gearOffer;
 const isActive=g.phase==='prepare'&&me?.id===g.activePlayer;
 const involved=!!pending&&(pending.from===me?.id||pending.to===me?.id);
 if(g.phase!=='prepare')return null;
 if(pending&&(involved||!me)){
  const from=playerName(pending.from),to=playerName(pending.to),recipient=pending.to===me?.id;
  return <section className="gear-trade" data-testid="dungeon-gear-offer"><h3>{ru?'Предложение обмена':'Gear exchange offer'}</h3>
   <p>{from} ⇄ {to} · {ru?'До открытия двери':'Before the door opens'}</p>
   <PairView {...pending} ru={ru} from={from} to={to}/>
   {send&&involved&&<div className="gear-trade-actions">{recipient?<><button type="button" className="primary" data-testid="dungeon-trade-accept" disabled={!available} onClick={()=>send({type:'DUNGEON_GEAR_REPLY',offerId:pending.id,accept:true})}>{ru?'Обменяться':'Accept exchange'}</button><button type="button" className="secondary" data-testid="dungeon-trade-decline" disabled={!available} onClick={()=>send({type:'DUNGEON_GEAR_REPLY',offerId:pending.id,accept:false})}>{ru?'Отказаться':'Decline'}</button></>:<button type="button" className="secondary" data-testid="dungeon-trade-cancel" disabled={!available} onClick={()=>send({type:'DUNGEON_GEAR_CANCEL',offerId:pending.id})}>{ru?'Отменить запрос':'Cancel offer'}</button>}</div>}
   {send&&involved&&<small>{ru?'Обмен не удерживает ход. Открытие двери отменяет запрос.':'Trading never holds up a turn. Opening the door cancels the offer.'}</small>}
  </section>;
 }
 if(!isActive||!me||!send||pending)return null;
 const pairs:Pair[]=g.players.filter(p=>p.id!==me.id).flatMap(p=>me.gear.filter(c=>c.slot&&c.slot!=='role').flatMap(give=>{
  const want=p.gear.find(c=>c.slot===give.slot&&c.kind==='gear');return want?[{target:p.id,give,want,fromDelta:swapGearDelta(me,give,want),toDelta:swapGearDelta(p,want,give)}]:[];
 }));
 if(!pairs.length)return null;
 const key=(p:Pair)=>p.target+':'+p.give.id+':'+p.want.id;
 const choice=pairs.find(p=>key(p)===selected)??pairs[0];
 return <section className="gear-trade gear-trade-create">
  <button type="button" className="secondary" data-testid="dungeon-trade-toggle" aria-expanded={expanded} disabled={!available} onClick={()=>setExpanded(!expanded)}>{ru?'Обменять снаряжение':'Trade gear'} {expanded?'−':'+'}</button>
  {expanded&&<div><p>{ru?'Выберите предметы одного слота. Друг должен согласиться.':'Choose gear in the same slot. Your friend must agree.'}</p>
   <select data-testid="dungeon-trade-pair" aria-label={ru?'Выбор обмена':'Choose exchange'} value={key(choice)} onChange={e=>setSelected(e.target.value)}>
    {pairs.map(p=><option key={key(p)} value={key(p)}>{playerName(p.target)} · {ru?p.give.name:p.give.en} ⇄ {ru?p.want.name:p.want.en}</option>)}
   </select>
   <PairView {...choice} ru={ru} from={playerName(me.id)} to={playerName(choice.target)}/>
   <button className="primary" type="button" data-testid="dungeon-trade-offer" disabled={!available} onClick={()=>{if(send({type:'DUNGEON_GEAR_OFFER',target:choice.target,give:choice.give.id,want:choice.want.id}))setExpanded(false)}}>{ru?'Предложить обмен':'Offer exchange'}</button>
  </div>}
 </section>;
}

import {GOODS,goodsStandings,type GamePlayer,type Good} from '../../../packages/games/tile-kingdom/src/index';
export const goodsIcons:Record<Good,string>={wine:'🍷',grain:'🌾',cloth:'🧵'};
export const goodsNames={ru:{wine:'Вино',grain:'Зерно',cloth:'Ткань'},en:{wine:'Wine',grain:'Grain',cloth:'Cloth'}};
type PlayerName=(id:string)=>string;
export function GoodsRow({player,ru}:{player:GamePlayer;ru:boolean}){
 return player.goods?<div className="tk-goods" aria-label={ru?'Товары':'Goods'}>{GOODS.map(g=><span key={g} title={goodsNames[ru?'ru':'en'][g]} aria-label={goodsNames[ru?'ru':'en'][g]+': '+player.goods![g]}>{goodsIcons[g]} <b>{player.goods![g]}</b></span>)}</div>:null;
}
/** Live standings are conditional; only final review calls them awarded points. */
export function LiveGoods({players,self,ru,name}:{players:GamePlayer[];self:string;ru:boolean;name:PlayerName}){
 return <div className="tk-goods-cards" aria-label={ru?'Товары и лидеры':'Goods and leaders'}>{goodsStandings(players).map(row=>{
   const mine=row.awards.find(a=>a.player===self);
   const leading=!!mine?.points;
   const leaders=row.leaders.map(name).join(', ');
   const label=row.maximum===0?(ru?'Пока нет лидера':'No leader yet'):leading?(row.leaders.length>1?(ru?'Делите лидерство':'Tied lead'):(ru?'Вы лидируете':'You lead')):(ru?'Лидер: ':'Leader: ')+leaders;
   return <div key={row.good} className={'tk-goods-card '+(leading?'leading':'')} data-testid={'live-good-'+row.good}>
     <span><span aria-hidden="true">{goodsIcons[row.good]}</span> {goodsNames[ru?'ru':'en'][row.good]}</span>
     <strong>{mine?.quantity??0}</strong>
     <small title={label}>{label}{!leading&&row.maximum>0?' · '+row.maximum:''}</small>
   </div>;
 })}</div>;
}
export function GoodsBreakdown({players,filter,ru,name}:{players:GamePlayer[];filter:string;ru:boolean;name:PlayerName}){
 const rows=goodsStandings(players);
 return <section className="tk-goods-breakdown" aria-label={ru?'Бонусы за товары':'Goods bonuses'} data-testid="goods-breakdown">
   {rows.map(row=>{
     const filtered=filter==='all'?row.awards:row.awards.filter(a=>a.player===filter);
     const total=filtered.reduce((s,a)=>s+a.points,0);
     const leaders=row.leaders.map(name);
     const explanation=row.maximum===0?(ru?'Никто не собрал этот товар':'Nobody collected this good'):
        filter==='all'?(row.leaders.length>1?(ru?'Ничья: ':'Tie: '):(ru?'Лидер: ':'Leader: '))+leaders.join(', ')+' · '+row.maximum+(ru?' шт.':' collected'):
        name(filter)+': '+(filtered[0]?.quantity??0)+(ru?' · максимум ':' · leading count ')+row.maximum+(row.leaders.length>1&&row.leaders.includes(filter)?(ru?' · делит лидерство':' · tied lead'):(ru?' · лидер(ы): ':' · leader(s): ')+leaders.join(', '));
     return <div key={row.good} className="tk-goods-breakdown-row" data-testid={'final-good-'+row.good}>
        <span aria-hidden="true">{goodsIcons[row.good]}</span><div><b>{goodsNames[ru?'ru':'en'][row.good]}</b><small>{explanation}</small>
        {filter==='all'&&row.maximum>0&&<small>{ru?'Каждому лидеру +10':'Each leader +10'}</small>}</div><strong>+{total}</strong>
     </div>;
   })}
 </section>;
}

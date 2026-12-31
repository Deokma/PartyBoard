import {useEffect,useRef,useState} from 'react';
import {copy,type Copy} from './i18n';
import type {PublicGame,ScoreAward,PlayerScoreSummary,FeatureKind} from '../../../packages/games/tile-kingdom/src/index';
import type {Player} from './network';
import {PlayerToken} from './screens';
import {GoodsBreakdown} from './TileGoods';
import './score-review.css';

const kinds=['road','city','monastery','field'] as const;
const icon:Record<FeatureKind,string>={road:'↝',city:'▥',monastery:'✝',field:'❧'};
const labels={ru:{road:'Дорога',city:'Город',monastery:'Монастырь',field:'Поле',all:'Все игроки',heading:'Разбор очков',total:'Всего',during:'За игру',final:'В финале',history:'Начисления',choose:'Выберите начисление, чтобы увидеть объект на поле.',completed:'Объект завершён',incomplete:'Объект не завершён',turn:'Ход',tiles:'плиток',shields:'гербов',cities:'завершённых городов',neighborhood:'плиток вокруг и с монастырём',majority:'большинство',minority:'меньшинство',meeples:'фигурок',clear:'Снять подсветку',untracked:'Очки из старой версии без подробной истории',empty:'Нет записанных начислений',context:'Пунктир: дополнительные плитки, участвовавшие в подсчёте.',selected:'Выбранный объект выделен на поле.',review:'Разобрать партию',back:'Итоги партии',award:'Начисление'},en:{road:'Road',city:'City',monastery:'Monastery',field:'Field',all:'All players',heading:'Score breakdown',total:'Total',during:'During play',final:'At the end',history:'Awards',choose:'Select an award to highlight the feature on the board.',completed:'Complete',incomplete:'Incomplete',turn:'Turn',tiles:'tiles',shields:'shields',cities:'completed cities',neighborhood:'monastery and surrounding tiles',majority:'majority',minority:'minority',meeples:'meeples',clear:'Clear highlight',untracked:'Points from an older version without detailed history',empty:'No recorded awards',context:'Dashed markers: other tiles contributing points.',selected:'The selected feature is highlighted on the board.',review:'Review match',back:'Match results',award:'Award'}} as const;
export const reviewLabels=(t:Copy)=>labels[t===copy.ru?'ru':'en'];
function counted(n:number,forms:readonly [string,string,string]){const tens=n%100,ones=n%10;return n+' '+forms[tens>=11&&tens<=14?2:ones===1?0:ones>=2&&ones<=4?1:2]}
export function scoreFormula(a:ScoreAward,t:Copy):string{
 const l=reviewLabels(t),ru=t===copy.ru;
 if(a.kind==='city'){const tiles=ru?counted(a.units,['плитка','плитки','плиток']):a.units+' '+l.tiles;const shields=ru?counted(a.shields,['герб','герба','гербов']):a.shields+' '+l.shields;return '('+tiles+' + '+shields+') × '+a.pointsPerUnit+' = '+a.featurePoints;}
 const unit=ru?(a.kind==='field'?counted(a.units,['завершённый город','завершённых города','завершённых городов']):counted(a.units,['плитка','плитки','плиток'])):a.units+' '+(a.kind==='field'?l.cities:a.kind==='monastery'?l.neighborhood:l.tiles);
 return unit+' × '+a.pointsPerUnit+' = '+a.featurePoints;
}
function fallbackSummary(game:PublicGame):PlayerScoreSummary[]{return game.players.map(p=>{
 const byKind={road:0,city:0,monastery:0,field:0};let during=0,final=0;
 for(const entry of game.scoreLedger??[]){const pts=entry.awards.find(a=>a.player===p.id)?.points??0;byKind[entry.kind]+=pts;if(entry.timing==='during')during+=pts;else final+=pts;}
 const tradeBonus=p.tradeBonus??0;final+=tradeBonus;
 return {player:p.id,total:p.score,recorded:during+final,untracked:Math.max(0,p.score-during-final),during,final,byKind,...(tradeBonus?{tradeBonus}:{})};
})}
export function ScoreReview({t,game,players,selected,onSelect,initialPlayer='all'}:{t:Copy;game:PublicGame;players:Player[];selected:number|null;onSelect:(n:number|null)=>void;initialPlayer?:string}){
 const l=reviewLabels(t),[filter,setFilter]=useState(initialPlayer);
 const summaries=game.scoreSummary??fallbackSummary(game);
 const shown=summaries.filter(s=>filter==='all'||s.player===filter);
 const totals=shown.reduce((a,s)=>{a.total+=s.total;a.during+=s.during;a.final+=s.final;a.untracked+=s.untracked;a.tradeBonus+=s.tradeBonus??0;for(const k of kinds)a.byKind[k]+=s.byKind[k];return a},{total:0,during:0,final:0,untracked:0,tradeBonus:0,byKind:{road:0,city:0,monastery:0,field:0}});
 const entries=(game.scoreLedger??[]).filter(a=>filter==='all'||a.awards.some(p=>p.player===filter));
 const current=entries.find(a=>a.sequence===selected);
 const detailRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(current&&matchMedia("(max-width:740px)").matches)detailRef.current?.scrollIntoView({block:"start",behavior:"instant"})},[current?.sequence]);
 const name=(id:string)=>players.find(p=>p.id===id)?.nickname??id;
 return <section className="score-review parchment" data-testid="score-review">
 <header><span className="eyebrow">{t.results}</span><h2>{l.heading}</h2><label className="review-filter"><span>{t.players}</span><select data-testid="review-player" value={filter} onChange={e=>{setFilter(e.target.value);onSelect(null)}}><option value="all">{l.all}</option>{players.map(p=><option key={p.id} value={p.id}>{p.nickname}</option>)}</select></label></header>
 <div className="review-total"><div><small>{l.during}</small><b data-testid="review-during">{totals.during}</b></div><div><small>{l.final}</small><b data-testid="review-final">{totals.final}</b></div><div className="sum"><small>{l.total}</small><b data-testid="review-total">{totals.total}</b></div></div>
 <div className="review-kinds">{kinds.map(k=><div key={k} className={'review-kind '+k}><span>{icon[k]}</span><div><small>{l[k]}</small><b>{totals.byKind[k]}</b></div></div>)}</div>
 {game.expansions?.traders?<details className="tk-result-goods"><summary>{t===copy.ru?"Бонусы за товары":"Goods bonuses"}: +{totals.tradeBonus}</summary><GoodsBreakdown players={game.players} filter={filter} ru={t===copy.ru} name={name}/></details>:totals.tradeBonus>0&&<p className="review-note">{t===copy.ru?"Бонус за товары":"Goods majority bonus"}: +{totals.tradeBonus}</p>}
 {totals.untracked>0&&<p className="review-untracked">{l.untracked}: +{totals.untracked}</p>}
 {current?<div ref={detailRef} className="review-detail" data-testid="review-detail"><div className="detail-title"><span className={'review-icon '+current.kind}>{icon[current.kind]}</span><div><strong>{l[current.kind]}</strong><small>{current.timing==='final'?l.final:l.turn+' '+current.turn}{current.kind!=='field'?' · '+(current.complete?l.completed:l.incomplete):''}</small></div><button className="review-clear" aria-label={l.clear} title={l.clear} onClick={()=>onSelect(null)}>×</button></div><div className="review-formula" data-testid="review-formula">{scoreFormula(current,t)}</div>{current.awards.map(a=>{const p=players.find(p=>p.id===a.player);return <div className="review-award-person" key={a.player}>{p&&<PlayerToken p={p}/>}<div><strong>{name(a.player)}</strong><small>{game.expansions?.inns?(t===copy.ru?"Влияние: ":"Influence: ")+a.meeples:(t===copy.ru?counted(a.meeples,["фигурка","фигурки","фигурок"]):a.meeples+" "+l.meeples)} · {a.majority?l.majority:l.minority}{a.pigBonus?" · "+(t===copy.ru?"свинка":"pig")+" +"+a.pigBonus:""}</small></div><b>+{a.points}</b></div>})}<p className="review-note">{l.selected}{current.contextTiles?.length?' '+l.context:''}</p></div>:<p className="review-note">{l.choose}</p>}
 <div className="review-history"><h3>{l.history} <span>{entries.length}</span></h3>{entries.length?entries.map(a=>{const awards=a.awards.filter(p=>filter==='all'||p.player===filter);return <button key={a.sequence} type="button" className={'review-event '+(selected===a.sequence?'selected':'')} data-testid={'review-event-'+a.sequence} aria-pressed={selected===a.sequence} onClick={()=>onSelect(selected===a.sequence?null:a.sequence)}><span className={'review-icon '+a.kind}>{icon[a.kind]}</span><span className="event-label"><strong>{l[a.kind]}</strong><small>{a.timing==='final'?l.final:l.turn+' '+a.turn} · {awards.map(p=>name(p.player)).join(', ')}</small></span><b>+{awards.reduce((sum,p)=>sum+p.points,0)}</b></button>}):<p className="review-note">{l.empty}</p>}</div>
 </section>
}

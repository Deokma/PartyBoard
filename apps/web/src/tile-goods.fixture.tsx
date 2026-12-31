import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ScoreReview} from './ScoreReview';
import {copy} from './i18n';
import type {PublicGame} from '../../../packages/games/tile-kingdom/src/index';
import type {Player} from './network';
const game:PublicGame={board:[],players:[
 {id:'a',score:10,meeples:7,goods:{wine:2,grain:0,cloth:1},tradeBonus:10},
 {id:'b',score:20,meeples:7,goods:{wine:2,grain:0,cloth:3},tradeBonus:20},
 {id:'c',score:0,meeples:7,goods:{wine:0,grain:0,cloth:0},tradeBonus:0}
],currentPlayer:'a',phase:'finished',currentTile:null,remaining:0,legalPlacements:[],meepleOptions:[],
 lastPlaced:null,meeples:[],discarded:0,expansions:{traders:true}};
const players:Player[]=[{id:'a',nickname:'Alice',color:'red',connected:true,ready:true},{id:'b',nickname:'Bob',color:'blue',connected:true,ready:true},{id:'c',nickname:'Carol',color:'green',connected:true,ready:true}];
function Fixture(){const [ru,setRu]=useState(true);return <main style={{width:'100%',maxWidth:520,margin:'0 auto'}}><button data-testid="fixture-locale" onClick={()=>setRu(!ru)}>RU / EN</button><ScoreReview t={ru?copy.ru:copy.en} game={game} players={players} selected={null} onSelect={()=>{}}/></main>}
export function showGoodsReview(){const root=document.createElement('div');document.body.replaceChildren(root);createRoot(root).render(<Fixture/>);}

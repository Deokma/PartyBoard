import {createRoot} from 'react-dom/client';
import {Board} from './Board';
import type {PublicGame} from '../../../../packages/games/tile-kingdom/src/index';
import './board.css';
/** Deterministic road layout for a renderer-only visual regression. */
export function mountRoadFixture(view:'2d'|'3d'){
 const game:PublicGame={board:[
  {x:-1,y:0,tileId:'straight',rotation:1},{x:0,y:0,tileId:'start',rotation:0},{x:1,y:0,tileId:'straight',rotation:1},{x:2,y:0,tileId:'crossroads',rotation:0},
  {x:2,y:-1,tileId:'bend',rotation:1},{x:3,y:0,tileId:'bend',rotation:3},{x:2,y:1,tileId:'junction',rotation:0},
 ],players:[{id:'p1',score:0,meeples:7},{id:'p2',score:0,meeples:7}],currentPlayer:'p1',phase:'tile',currentTile:'bend',remaining:64,legalPlacements:[],meepleOptions:[],lastPlaced:null,meeples:[],discarded:0};
 document.body.replaceChildren();
 const host=document.createElement('main');host.style.cssText='width:100%;height:100vh;display:flex;align-items:stretch;justify-content:center;overflow:hidden;background:#dce7d6';
 document.body.style.margin='0';document.body.appendChild(host);
 createRoot(host).render(<Board view={view} game={game}/>);
}

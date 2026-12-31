import {createRoot} from 'react-dom/client';
import {DungeonMatch} from './Dungeon';
import {copy} from './i18n';
import {createGame,applyGameAction,publicGame,type DungeonAction,type Card} from '../../../packages/games/loot-betrayal/src/index';
import {handTemplates,monsters} from '../../../packages/games/loot-betrayal/src/cards';
import type {RoomState,Session,RoomAction} from './network';
export function showAbilityFixture(role:Session['role']='player',mode:'boost'|'aid'='boost'){
 document.body.replaceChildren();const mount=document.createElement('div');mount.className='app';document.body.append(mount);const root=createRoot(mount);
 let model=createGame(['a','b'],true,()=>.5);
 const get=(en:string,id:string):Card=>({...handTemplates.find(c=>c.en===en)!,id});
 model.players[0].level=3;model.players[0].gear=[get('Woodland lawyer’s axe','fixture-gear')];model.players[0].hand=[get('Dried lightning','fixture-boost')];model.players[1].hand=[get('Thermos of fellowship','fixture-aid')];
 const monster={...monsters.find(m=>m.en==='Skeleton accountant')!,power:8,ability:'unarmored' as const};
 model.doors=[{kind:'monster',monster}];model=applyGameAction(model,'a',{type:'DUNGEON_OPEN'});if(mode==='boost')model=applyGameAction(model,'b',{type:'DUNGEON_PASS'});
 const session:Session={id:role==='player'?(mode==='aid'?'b':'a'):'host',code:'TEST',token:'fixture',role};
 const render=()=>{
  const state:RoomState<ReturnType<typeof publicGame>>={code:'TEST',gameId:'loot-betrayal',status:model.phase==='finished'?'FINISHED':'IN_GAME',revision:1,players:[{id:'a',nickname:'Первый',color:'red',ready:true,connected:true,dungeonHero:'pirate'},{id:'b',nickname:'Второй',color:'blue',ready:true,connected:true,dungeonHero:'mage'}],settings:{short:true,timerSeconds:0,assistance:true},game:publicGame(model,session.id),paused:false,deadline:null};
  root.render(<DungeonMatch t={copy.ru} state={state} session={session} available send={(action:RoomAction)=>{model=applyGameAction(model,session.id,action as DungeonAction);render();return true}} exit={()=>undefined}/>);
 };
 render();
}

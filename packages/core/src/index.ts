/** Registered game adapters isolate room/session/networking code from rule engines. */
import * as tile from "../../games/tile-kingdom/src/index";
import * as dungeonGame from "../../games/loot-betrayal/src/index";
import * as courtGame from "../../games/crown-conspiracy/src/index";
import * as islandGame from "../../games/island-traders/src/index";
import * as horizonGame from "../../games/seven-horizons/src/index";
import type { RoomSettings } from "../../protocol/src/index";

export interface GameAdapter {
  readonly id: string;
  create(players: string[], settings: RoomSettings): unknown;
  apply(state: unknown, player: string, action: Readonly<Record<string, unknown>>): unknown;
  view(state: unknown, viewer?: string): unknown;
  turn(state: unknown): { player: string; finished: boolean; turnKey?:string };
  automaticTurn(state: unknown): unknown;
  /** Optional shared timer: resolve the current simultaneous round in one transition. */
  automaticRound?(state: unknown): unknown;
  acceptsConcurrent?(state:unknown,action:Readonly<Record<string,unknown>>):boolean;
}
const tileKingdom: GameAdapter = {
  id: "tile-kingdom",
  create: (players, settings) => tile.createGame(players, { short:settings.short, simplified:settings.simplified, inns:settings.inns, traders:settings.traders }),
  apply: (state, player, action) => {
    // Core protocol validation already checked the shape and numeric bounds. The
    // authoritative engine still independently checks legality and turn order.
    if(!["PLACE_TILE", "PLACE_MEEPLE", "SKIP_MEEPLE", "END_TURN"].includes(String(action.type)))throw Error("Unknown game action");
    return tile.applyGameAction(state as tile.GameState, player, action as tile.GameAction);
  },
  view: state => tile.publicGame(state as tile.GameState),
  turn: state => {
    const s=state as tile.GameState;
    return {player:s.currentPlayer, finished:s.phase==="finished",turnKey:s.extraTurn?"bonus":undefined};
  },
  automaticTurn: state => tile.autoTurn(state as tile.GameState)
};

const dungeon: GameAdapter = {
  id:"loot-betrayal",
  create:(players,settings)=>dungeonGame.createGame(players,settings.short),
  apply:(state,player,action)=>dungeonGame.applyGameAction(state as dungeonGame.State,player,action as dungeonGame.DungeonAction),
  view:(state,viewer)=>dungeonGame.publicGame(state as dungeonGame.State,viewer),
  turn:state=>({player:dungeonGame.actor(state as dungeonGame.State),finished:(state as dungeonGame.State).phase==="finished"}),
  automaticTurn:state=>dungeonGame.autoTurn(state as dungeonGame.State)
};
const court:GameAdapter={
 id:"crown-conspiracy",
 create:(players,settings)=>courtGame.createGame(players,settings.short),
 apply:(state,player,action)=>courtGame.applyGameAction(state as courtGame.State,player,action as courtGame.CourtAction),
 view:(state,viewer)=>courtGame.publicGame(state as courtGame.State,viewer),
 turn:state=>({player:courtGame.actor(state as courtGame.State),finished:(state as courtGame.State).phase==="finished"}),
 automaticTurn:state=>courtGame.autoTurn(state as courtGame.State)
};
const island:GameAdapter={
 id:"island-traders",
 create:(players,settings)=>islandGame.createGame(players,settings.short),
 apply:(state,player,action)=>islandGame.applyGameAction(state as islandGame.State,player,action as islandGame.IslandAction),
 view:(state,viewer)=>islandGame.publicGame(state as islandGame.State,viewer),
 turn:state=>({player:islandGame.actor(state as islandGame.State),finished:(state as islandGame.State).phase==="finished"}),
 automaticTurn:state=>islandGame.autoTurn(state as islandGame.State)
};
const horizon:GameAdapter={
 id:"seven-horizons",
 create:(players,settings)=>horizonGame.createGame(players,settings.short),
 acceptsConcurrent:(state,action)=>{const s=state as horizonGame.State;return s.phase==="draft"&&action.type==="HORIZON_CHOOSE"&&action.draftId===s.draftId&&action.era===s.era&&action.round===s.round},
 apply:(state,player,action)=>{if(!horizon.acceptsConcurrent!(state,action))throw Error("Draft changed; choose again");return horizonGame.applyGameAction(state as horizonGame.State,player,action as horizonGame.HorizonAction)},
 view:(state,viewer)=>horizonGame.publicGame(state as horizonGame.State,viewer),
 turn:state=>({player:horizonGame.actor(state as horizonGame.State),finished:(state as horizonGame.State).phase==="finished"}),
 automaticTurn:state=>horizonGame.autoTurn(state as horizonGame.State),
 automaticRound:state=>horizonGame.autoRound(state as horizonGame.State)
};
const games = new Map<string,GameAdapter>([[tileKingdom.id,tileKingdom],[dungeon.id,dungeon],[court.id,court],[island.id,island],[horizon.id,horizon]]);
export const DEFAULT_GAME_ID = tileKingdom.id;
export function getGame(id:string): GameAdapter|undefined {return games.get(id);}
export function requireGame(id:string):GameAdapter {
  const game=getGame(id);
  if(!game)throw Error("Unknown game");
  return game;
}
export function availableGameIds():string[] {return [...games.keys()];}

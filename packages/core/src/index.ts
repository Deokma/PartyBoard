/** Registered game adapters isolate room/session/networking code from rule engines. */
import * as tile from "../../games/tile-kingdom/src/index";
import type { RoomSettings } from "../../protocol/src/index";

export interface GameAdapter {
  readonly id: string;
  create(players: string[], settings: RoomSettings): unknown;
  apply(state: unknown, player: string, action: Readonly<Record<string, unknown>>): unknown;
  view(state: unknown): unknown;
  turn(state: unknown): { player: string; finished: boolean };
  automaticTurn(state: unknown): unknown;
}
const tileKingdom: GameAdapter = {
  id: "tile-kingdom",
  create: (players, settings) => tile.createGame(players, { short:settings.short, simplified:settings.simplified }),
  apply: (state, player, action) => {
    // Core protocol validation already checked the shape and numeric bounds. The
    // authoritative engine still independently checks legality and turn order.
    if(!["PLACE_TILE", "PLACE_MEEPLE", "SKIP_MEEPLE", "END_TURN"].includes(String(action.type)))throw Error("Unknown game action");
    return tile.applyGameAction(state as tile.GameState, player, action as tile.GameAction);
  },
  view: state => tile.publicGame(state as tile.GameState),
  turn: state => {
    const s=state as tile.GameState;
    return {player:s.currentPlayer, finished:s.phase==="finished"};
  },
  automaticTurn: state => tile.autoTurn(state as tile.GameState)
};
const games = new Map<string,GameAdapter>([[tileKingdom.id,tileKingdom]]);
export const DEFAULT_GAME_ID = tileKingdom.id;
export function getGame(id:string): GameAdapter|undefined {return games.get(id);}
export function requireGame(id:string):GameAdapter {
  const game=getGame(id);
  if(!game)throw Error("Unknown game");
  return game;
}
export function availableGameIds():string[] {return [...games.keys()];}

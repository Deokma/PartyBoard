import type {PublicGame} from '../../../packages/games/tile-kingdom/src/index';
/** A new placement is a new interaction even when the builder grants another
 * turn to the same player and the drawn tile has the same definition. */
export const tileInteractionKey=(game:Pick<PublicGame,"currentPlayer"|"currentTile"|"phase"|"board">)=>
 JSON.stringify([game.currentPlayer,game.currentTile,game.phase,game.board.length]);

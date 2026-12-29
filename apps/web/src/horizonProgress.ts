import {score, type Card, type Discipline, type PublicHorizon} from '../../../packages/games/seven-horizons/src/index';

export type CitySeat = PublicHorizon['players'][number];
type HandCard = NonNullable<PublicHorizon['private']>['hand'][number];

export function scienceCounts(built: Card[]) {
  const counts: Record<Discipline, number> = {stars:0, healing:0, craft:0};
  for (const card of built) if (card.science) counts[card.science]++;
  return counts;
}

// The published city is sufficient for the game's own scoring function.
// No other player's hand or pending choice is needed for either calculation.
function cityScore(city: CitySeat, built: Card[], coins: number) {
  return score({id:city.id, built, coins, expedition:city.score.expedition, hand:[], choice:null});
}

export function previewBuild(city: CitySeat, card: HandCard) {
  const coins = city.coins - card.buildCost + card.coins;
  const after = cityScore(city, [...city.built, card], coins);
  return {
    coins, points: after.total - city.score.total,
    knowledge: after.knowledge - city.score.knowledge,
    treasury: after.treasury - city.score.treasury,
    diversity: after.diversity - city.score.diversity,
  };
}

export function neighbors(cities: CitySeat[], city: CitySeat) {
  const index = cities.findIndex(s => s.id === city.id);
  const left = cities[(index+1) % cities.length];
  const right = cities[(index+cities.length-1) % cities.length];
  return left.id === right.id ? [left] : [left, right];
}

export function guardWins(cities: CitySeat[], city: CitySeat, bonus = 0) {
  return neighbors(cities,city).filter(other => city.strength + bonus > other.strength).length;
}

// Reconstruct the last completed round from public events, including after a
// reconnect. Only the last round can be reconstructed from current balances.
export function lastMove(g: PublicHorizon, city: CitySeat) {
  const last = g.events.at(-1);
  if (!last) return null;
  const event = g.events.find(e => e.player === city.id && e.era === last.era && e.round === last.round);
  if (!event) return null;
  const coins = event.coins - event.cost;
  const built = city.built.filter(c => c.id !== event.card.id);
  const before = cityScore(city, built, city.coins - coins);
  const guard = event.round === g.rounds ? guardWins(g.players,city) * 2 * event.era : 0;
  // Both totals currently include the same expedition balance.
  return {event, coins, guard, points: city.score.total - before.total + guard,
    knowledge:city.score.knowledge - before.knowledge,
    diversity:city.score.diversity - before.diversity,
    treasury:city.score.treasury - before.treasury};
}

export const signed = (n: number) => n > 0 ? '+' + n : String(n);

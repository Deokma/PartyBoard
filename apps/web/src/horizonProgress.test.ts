import {describe, expect, it} from 'vitest';
import {applyGameAction, createGame, publicGame, type State} from '../../../packages/games/seven-horizons/src/index';
import {guardWins, lastMove, neighbors, previewBuild} from './horizonProgress';

describe('Seven Horizons controller', () => {
  for (const n of [2,3,5]) for (const short of [false,true]) {
    it('predicts every revealed balance for ' + n + ' seats, short=' + short, () => {
      let seed=12;
      const random=()=>((seed=seed*16807%2147483647)/2147483647);
      const ids=Array.from({length:n},(_,i)=>'p'+i);
      let state:State=createGame(ids, short, random);
      let turns=0;
      while(state.phase!=='finished'){
        const before=publicGame(state);
        const forecasts=ids.map((id,i)=>{
          const game=publicGame(state,id), city=game.players[i];
          const hand=game.private!.hand;
          const pick=hand.find(c=>c.canBuild && c.guard) ?? hand.find(c=>c.canBuild) ?? hand[0];
          const sell=!pick.canBuild || (i+turns)%5===0;
          const forecast=sell ? {points:1,coins:city.coins+3} : previewBuild(city,pick);
          state=applyGameAction(state,id,{type:'HORIZON_CHOOSE',cardId:pick.id,mode:sell?'salvage':'build'});
          if (i<n-1) expect(publicGame(state).events).toEqual(before.events);
          return forecast;
        });
        const after=publicGame(state);
        for(const [i,city] of after.players.entries()){
          const move=lastMove(after,city)!;
          expect(move.coins).toBe(city.coins-before.players[i].coins);
          expect(move.points).toBe(city.score.total-before.players[i].score.total);
          expect(move.guard).toBe(city.score.expedition-before.players[i].score.expedition);
          expect(forecasts[i].points+move.guard).toBe(move.points);
          expect(forecasts[i].coins).toBe(city.coins);
        }
        turns++;
      }
      expect(turns).toBe(short?9:12);
    });
  }
  it('counts one rival in a duel and never counts a tie as a win',()=>{
    const {players}=publicGame(createGame(['a','b']));
    expect(neighbors(players,players[0])).toEqual([players[1]]);
    expect(guardWins(players,players[0])).toBe(0);
    expect(guardWins(players,players[0],1)).toBe(1);
  });
});

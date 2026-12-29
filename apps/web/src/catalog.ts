import type {CSSProperties} from 'react';
import tile from './art/covers/tile.webp';
import tileSmall from './art/covers/tile-small.webp';
import dungeon from './art/covers/dungeon.webp';
import dungeonSmall from './art/covers/dungeon-small.webp';
import court from './art/covers/court.webp';
import courtSmall from './art/covers/court-small.webp';
import island from './art/covers/island.webp';
import islandSmall from './art/covers/island-small.webp';
import horizon from './art/covers/horizon.webp';
import horizonSmall from './art/covers/horizon-small.webp';

// Cover URLs only. Match components, rules engines and card decks load separately.
export const games = [
  {
    id:'tile-kingdom', name:'Tile Kingdom', cover:tile, thumb:tileSmall,
    color:'#145e4b', ink:'#123e34', minutes:'25–45',
    genre:['Стратегия','Strategy'],
    pitch:['Прокладывайте дороги, достраивайте города и отправляйте фигурки за очками. К концу партии из отдельных плиток сложится целое королевство.',
      'Lay roads, finish cities and claim features with your meeples. Watch a shared kingdom grow, one tile at a time.']
  },
  {
    id:'loot-betrayal', name:'Loot & Betrayal', cover:dungeon, thumb:dungeonSmall,
    color:'#a73822', ink:'#551f23', minutes:'15–35',
    genre:['Карточная RPG','Card RPG'],
    pitch:['Наденьте шлем из кастрюли и откройте дверь подземелья. Друзья решат, помочь вам в бою или подыграть монстру.',
      'Put on your cooking pot helmet and open the dungeon door. Your friends decide whether to help you or side with the monster.']
  },
  {
    id:'crown-conspiracy', name:'Crown & Conspiracy', cover:court, thumb:courtSmall,
    color:'#734580', ink:'#391f50', minutes:'20–40',
    genre:['Тайные роли','Secret roles'],
    pitch:['Тайно выберите роль при дворе. Зарабатывайте монеты и собирайте чертежи, чтобы построить самый ценный город.',
      'Secretly choose your role at court. Collect coins and blueprints to build the most valuable city.']
  },
  {
    id:'island-traders', name:'Island Traders', cover:island, thumb:islandSmall,
    color:'#006c7a', ink:'#073f52', minutes:'25–45',
    genre:['Торговля','Trade'],
    pitch:['Выберите место на берегу, проложите дороги и соберите урожай. Обменивайтесь ресурсами с соседями, чтобы превратить поселения в города.',
      'Find a spot on the coast, build roads and harvest resources. Trade with neighbors to grow your outposts into towns.']
  },
  {
    id:'seven-horizons', name:'Seven Horizons', cover:horizon, thumb:horizonSmall,
    color:'#36578e', ink:'#202f54', rounds:'9 / 12',
    genre:['Цивилизации','Civilizations'],
    pitch:['Проведите цивилизацию через три эпохи. Все выбирают карты одновременно и передают оставшиеся соседям. Что оставить себе — науку, культуру или военную мощь?',
      'Lead a civilization across three eras. Everyone chooses a card at once and passes the rest on. What will you keep — science, culture or military might?']
  }
] as const;

export type Game = typeof games[number];
export const gameLength = (game: Game, ru: boolean) => 'rounds' in game
  ? game.rounds + (ru ? ' раундов' : ' rounds')
  : game.minutes + (ru ? ' мин' : ' min');
export type GameId = Game['id'];
export const gameById = (id?: string | null): Game => games.find(game=>game.id===id) ?? games[0];
export const gamePath = (game: Game) => game.id === games[0].id ? '/host' : '/host?game='+game.id;
export const themeFor = (game: Game, controller = false): CSSProperties => ({
  '--game-color':game.color,
  '--game-ink':game.ink,
  '--game-cover':'url("'+(controller?game.thumb:game.cover)+'")',
  '--game-thumb':'url("'+game.thumb+'")'
} as CSSProperties);

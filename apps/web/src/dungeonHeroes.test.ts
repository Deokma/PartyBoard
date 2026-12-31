import {expect,it} from 'vitest';
import {DUNGEON_HEROES} from '../../../packages/protocol/src/index';
import {heroArtwork,heroNames} from './DungeonHeroes';
it('all twelve hero portrait IDs resolve to individual WebP artwork and localized names',()=>{
 const urls=DUNGEON_HEROES.map(hero=>heroArtwork(hero));
 expect(new Set(urls).size).toBe(12);
 for(const hero of DUNGEON_HEROES){expect(heroArtwork(hero)).toContain('dungeon-heroes/'+hero+'.webp');expect(heroNames[hero].every(Boolean)).toBe(true)}
});

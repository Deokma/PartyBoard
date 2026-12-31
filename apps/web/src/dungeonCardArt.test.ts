import {expect,it} from 'vitest';
import {handTemplates,doorTemplates} from '../../../packages/games/loot-betrayal/src/cards';
import {artKeyForCard,artKeyForMonster,artKeyForEvent,cardArtSlug,individualArtworkUrl,preferredArtworkUrl,type ArtKey,type CardArtIdentity} from './DungeonIllustrations';
import {encounterArt} from './dungeonEncounters';

it('resolves all 168 catalogue cards to distinct, present individual or original artwork URLs',()=>{
 const entries:{identity:CardArtIdentity;fallback:ArtKey}[]=handTemplates.map(c=>({identity:{family:'hand',name:c.en},fallback:artKeyForCard(c)}));
 for(const d of doorTemplates){
  if(d.kind==='monster')entries.push({identity:{family:'monster',name:d.monster.en},fallback:artKeyForMonster(d.monster)});
  else if(d.kind==='encounter')entries.push({identity:{family:'encounter',name:d.id},fallback:encounterArt[d.id]});
  else entries.push({identity:{family:'door',name:d.en!},fallback:d.kind==='trap'?'trap':'treasure'});
 }
 const individual=entries.filter(e=>individualArtworkUrl(e.identity));
 expect(individual).toHaveLength(152);
 expect(entries).toHaveLength(168);
 expect(new Set(entries.map(e=>e.identity.family+'-'+cardArtSlug(e.identity.name))).size).toBe(168);
 const urls=entries.map(e=>preferredArtworkUrl(e.fallback,e.identity));
 expect(urls.every(Boolean)).toBe(true);
 expect(new Set(urls).size).toBe(168);
 // The existing 16 paintings remain the actual images of their original cards.
 expect(artKeyForEvent('Landlord rat')).toBe('rat');
 expect(artKeyForEvent('Frying pan of vengeance')).toBe('pan');
 expect(individualArtworkUrl({family:'hand',name:'Frying pan of vengeance'})).toBeUndefined();
 expect(preferredArtworkUrl('pan',{family:'hand',name:'Card from old saved room'})).toBe(preferredArtworkUrl('pan'));
});
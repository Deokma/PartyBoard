import type {GameId} from './catalog';

const glyphs = {
  'tile-kingdom': <path d="M3 21V6h3v3h3V6h6v3h3V6h3v15h-7v-4a2 2 0 0 0-4 0v4zM12 6V2l4 1.5L12 5"/> ,
  'loot-betrayal': <>
    <path d="m3 3 4 1 11 11-3 3L4 7zM13 20l7-7m-3 4 4 4M14.4 7.6 18 4l3-1-1 4-3.6 3.6M11 20l-7-7m3 4-4 4m3-6 2-2m1 5 2-2"/>
  </>,
  'crown-conspiracy': <path d="m2 6 5 4 5-7 5 7 5-4-3 11H5zM5 21h14M12 10v3"/>,
  'island-traders': <path d="M3 15h18l-3 5H6zM12 3v12M9 5l-6 7h6zM14 4l6 8h-6"/> ,
  'seven-horizons': <>
    <circle cx="12" cy="12" r="8"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M16 8l-2.5 5.5L8 16l2.5-5.5z"/>
  </>
} satisfies Record<GameId, React.ReactNode>;

export function GameIcon({id}:{id:GameId}){
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    width="22" height="22" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {glyphs[id]}
  </svg>;
}

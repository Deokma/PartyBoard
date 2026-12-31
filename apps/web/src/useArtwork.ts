import {useState} from 'react';

/** Upgrading the art must not make a playable card depend on a single image.
 * Use the original local drawing if the painted texture fails to decode. */
export function useArtwork(painting: string | undefined, drawing: string | undefined, fallback?: string) {
  const [unavailable, setUnavailable] = useState<ReadonlySet<string>>(() => new Set());
  const src = [painting,drawing,fallback].find(url => url && !unavailable.has(url));
  const onError = () => {
    if (src) setUnavailable(current => new Set([...current, src]));
  };
  return {src, onError};
}

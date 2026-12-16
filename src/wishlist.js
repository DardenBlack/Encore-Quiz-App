import { gameSoundtrack } from './game-soundtracks.js';
export const WISHLIST_KEY = 'encore-wishlist';
export function readWishlist(storage) {
  try {
    storage ||= globalThis.localStorage;
    const items = JSON.parse(storage.getItem(WISHLIST_KEY) || '[]');
    if (!Array.isArray(items)) return [];
    return [...new Map(items.flatMap(a => {
      const game = gameSoundtrack(a?.id);
      if (game) return [[game.id, game]];
      return Number.isSafeInteger(a?.id) && a.id > 0 && typeof a.name === 'string' && a.name.trim()
        ? [[a.id, { id: a.id, name: a.name, genre: typeof a.genre === 'string' ? a.genre : 'Artist' }]] : [];
    })).values()];
  } catch { return []; }
}

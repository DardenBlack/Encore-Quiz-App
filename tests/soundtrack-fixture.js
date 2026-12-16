import { GAME_SOUNDTRACKS } from '../src/game-soundtracks.js';

// Identical track titles across games exercise game identity and ID-based scoring.
export function soundtrackSongs(collectionId) {
  const game = GAME_SOUNDTRACKS.find(game => game.collectionIds.includes(collectionId));
  if (!game) return [];
  return Array.from({ length: 16 }, (_, i) => ({
    collectionId, collectionName: `${game.name} (Original Soundtrack)`,
    artistId: 999, artistName: 'Original Composer',
    trackId: collectionId * 100 + i, trackName: i === 0 ? 'Main Theme' : `Track ${i}`,
    previewUrl: `https://example.com/${collectionId * 100 + i}.m4a`,
    trackViewUrl: `https://music.apple.com/us/album/${collectionId}`,
    artworkUrl100: 'https://example.com/100x100bb.jpg',
  }));
}

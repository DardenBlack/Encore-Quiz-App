// Only the external provider is mocked. Browser requests go through the real
// Express routes and their query validation, filtering, and response mapping.
import { soundtrackSongs } from './soundtrack-fixture.js';
import { FEATURED_ARTISTS } from '../src/featured-artists.js';
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (url.hostname !== 'itunes.apple.com') return originalFetch(input, options);
  const ids = (url.searchParams.get('id') || '').split(',').map(Number);
  if (url.pathname !== '/lookup' || ids.some(id => !id)) return new Response('{}', { status: 400 });
  const results = ids.flatMap(id => {
    const artist = FEATURED_ARTISTS.find(a => a.id === id);
    if (!artist) return soundtrackSongs(id);
    return Array.from({ length: 24 }, (_, i) => ({
      artistId: id, artistName: artist.name, trackId: id * 100 + i,
      trackName: `${artist.name} Track ${i}`, previewUrl: `https://example.com/${id * 100 + i}.m4a`, trackViewUrl: 'https://music.apple.com/',
    }));
  });
  return new Response(JSON.stringify({ results }), { headers: { 'content-type': 'application/json' } });
};

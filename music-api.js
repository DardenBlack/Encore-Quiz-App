import { Router } from 'express';

export function createMusicRouter(fetchMusic = fetch) {
  const router = Router();
  const cache = new Map();
  async function load(endpoint, params) {
    const key = `${endpoint}?${params}`;
    const cached = cache.get(key);
    if (cached && Date.now() - cached.time < 3600000) return cached.data;
    const response = await fetchMusic(`https://itunes.apple.com/${key}`, { signal: AbortSignal.timeout(18000) });
    if (!response.ok) throw new Error('Music service unavailable');
    const data = await response.json();
    if (!Array.isArray(data.results)) throw new Error('Invalid music response');
    if (cache.size >= 200) cache.delete(cache.keys().next().value);
    cache.set(key, { time: Date.now(), data });
    return data;
  }

  router.get('/artists', async (req, res) => {
    const term = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    if (term.length < 2) return res.status(400).json({ error: 'Enter at least two characters to search for an artist.' });
    try {
      const query = new URLSearchParams({ term, entity: 'musicArtist', attribute: 'artistTerm', media: 'music', country: 'US', limit: '20' });
      const data = await load('search', query);
      const artists = data.results.filter(a => a.artistId && a.artistName).map(a => ({ id: a.artistId, name: a.artistName, genre: a.primaryGenreName || 'Artist', url: a.artistLinkUrl || a.artistViewUrl }));
      res.json([...new Map(artists.map(a => [a.id, a])).values()]);
    } catch {
      res.status(502).json({ error: 'Artist search is unavailable right now. Please try again.' });
    }
  });

  router.get('/tracks', async (req, res) => {
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 100) : '';
    const artistId = typeof req.query.artistId === 'string' ? req.query.artistId : '';
    if (req.query.artistId !== undefined && !/^[1-9]\d{0,14}$/.test(artistId)) return res.status(400).json({ error: 'Choose a valid artist from the search results.' });
    if (!artistId && !artist) return res.status(400).json({ error: 'Choose an artist first.' });
    try {
      const query = artistId
        ? new URLSearchParams({ id: artistId, entity: 'song', limit: '200', country: 'US' })
        : new URLSearchParams({ term: artist, entity: 'song', attribute: 'artistTerm', limit: '50', country: 'US', media: 'music' });
      const data = await load(artistId ? 'lookup' : 'search', query);
      const tracks = data.results.filter(t => t.previewUrl && t.trackName && t.artistName && (artistId ? String(t.artistId) === artistId : t.artistName.toLowerCase().includes(artist.toLowerCase()))).map(t => ({ id: t.trackId, artistId: t.artistId, title: t.trackName, artist: t.artistName, preview: t.previewUrl, artwork: t.artworkUrl100?.replace('100x100bb', '300x300bb'), url: t.trackViewUrl }));
      res.json(tracks);
    } catch {
      res.status(502).json({ error: 'The music library is taking a break. Please try again in a moment.' });
    }
  });
  return router;
}

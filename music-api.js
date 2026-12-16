import { Router } from 'express';
import { artistSearchParams, trackRequest, normalizeArtists, normalizeTracks } from './src/music-catalog.js';
import { gameSoundtrack } from './src/game-soundtracks.js';
import { soundtrackRequest, normalizeSoundtracks } from './src/game-catalog.js';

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
      const query = artistSearchParams(term);
      const data = await load('search', query);
      res.json(normalizeArtists(data));
    } catch {
      res.status(502).json({ error: 'Artist search is unavailable right now. Please try again.' });
    }
  });

  router.get('/soundtracks', async (req, res) => {
    const ids = typeof req.query.gameIds === 'string' ? req.query.gameIds.split(',') : [];
    const games = [...new Set(ids)].map(gameSoundtrack);
    if (!ids.length || ids.length > 10 || games.some(game => !game)) return res.status(400).json({ error: 'Choose between one and ten valid games.' });
    try {
      const data = await load('lookup', soundtrackRequest(games));
      res.json(normalizeSoundtracks(data, games));
    } catch {
      res.status(502).json({ error: 'The music library is taking a break. Please try again in a moment.' });
    }
  });

  router.get('/tracks', async (req, res) => {
    const artist = typeof req.query.artist === 'string' ? req.query.artist.trim().slice(0, 100) : '';
    const artistId = typeof req.query.artistId === 'string' ? req.query.artistId : '';
    const artistIds = typeof req.query.artistIds === 'string' ? req.query.artistIds.split(',') : null;
    if (req.query.artistIds !== undefined && (!artistIds || artistIds.length < 1 || artistIds.length > 10 || artistIds.some(id => !/^[1-9]\d{0,14}$/.test(id)))) return res.status(400).json({ error: 'Choose between one and ten valid artists.' });
    if (req.query.artistId !== undefined && !/^[1-9]\d{0,14}$/.test(artistId)) return res.status(400).json({ error: 'Choose a valid artist from the search results.' });
    if (!artistIds && !artistId && !artist) return res.status(400).json({ error: 'Choose an artist first.' });
    try {
      const selected = artistIds ? [...new Set(artistIds)].map(id => ({ id })) : artistId ? { id: artistId } : artist;
      const { endpoint, params } = trackRequest(selected);
      const data = await load(endpoint, params);
      res.json(normalizeTracks(data, selected));
    } catch {
      res.status(502).json({ error: 'The music library is taking a break. Please try again in a moment.' });
    }
  });
  return router;
}

import { artistSearchParams, trackRequest, normalizeArtists, normalizeTracks } from './music-catalog';

import { requestCatalog, LIBRARY_ERROR as libraryError } from './catalog-request';
import { FEATURED_ARTISTS, featuredArtist } from './featured-artists';
import { gameSoundtrack } from './game-soundtracks';
import { soundtrackRequest, normalizeSoundtracks } from './game-catalog';
const hostedApi = import.meta.env.VITE_MUSIC_API_BASE?.replace(/\/+$/, '');

function remoteCatalog(endpoint, params, signal) {
  return requestCatalog(`https://itunes.apple.com/${endpoint}?${params}`, signal);
}

async function localRequest(path, signal) {
  const base = hostedApi ? `${hostedApi}/` : `${import.meta.env.BASE_URL}api/`;
  const response = await fetch(`${base}${path}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || libraryError);
  return data;
}

export async function searchArtists(query, { signal } = {}) {
  const term = query.trim().slice(0, 100);
  if (term.length < 2) throw new Error('Enter at least two characters to search for an artist.');
  if (import.meta.env.DEV || hostedApi) return { artists: await localRequest(`artists?q=${encodeURIComponent(term)}`, signal) };
  try { return { artists: normalizeArtists(await remoteCatalog('search', artistSearchParams(term), signal)) }; }
  catch (error) {
    if (signal?.aborted || error.status !== 403) throw error;
    const artists = FEATURED_ARTISTS.filter(artist => artist.name.toLowerCase().includes(term.toLowerCase()));
    if (!artists.length) throw error;
    return { artists, featuredOnly: true };
  }
}

export async function getTracks(artist) {
  const selected = (Array.isArray(artist) ? artist : [artist]).map(item => (typeof item === 'string' ? featuredArtist(item) || gameSoundtrack(item) : gameSoundtrack(item?.id)) || item);
  const games = selected.filter(item => item?.kind === 'game');
  if (games.length) {
    const music = selected.filter(item => item?.kind !== 'game');
    const gameTracks = import.meta.env.DEV || hostedApi
      ? localRequest(`soundtracks?gameIds=${encodeURIComponent(games.map(game => game.id).join(','))}`)
      : remoteCatalog('lookup', soundtrackRequest(games)).then(data => normalizeSoundtracks(data, games));
    return (await Promise.all([gameTracks, music.length ? getTracks(music.length === 1 ? music[0] : music) : []])).flat();
  }
  if (typeof artist === 'string') artist = featuredArtist(artist) || artist;
  if (Array.isArray(artist)) artist = artist.map(a => typeof a === 'string' ? featuredArtist(a) : a);
  if (import.meta.env.DEV || hostedApi) return localRequest(`tracks?${Array.isArray(artist) ? `artistIds=${artist.map(a => a.id).join(',')}` : typeof artist === 'object' ? `artistId=${artist.id}` : `artist=${encodeURIComponent(artist)}`}`);
  const { endpoint, params } = trackRequest(artist);
  return normalizeTracks(await remoteCatalog(endpoint, params), artist);
}

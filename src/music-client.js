import { artistSearchParams, trackRequest, normalizeArtists, normalizeTracks } from './music-catalog';

const cache = new Map();
let callbackId = 0;
const libraryError = 'The music library is taking a break. Please try again in a moment.';

// Apple also supports callbacks for browsers where cross-origin fetch is blocked.
function jsonp(url, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    const name = `__encoreMusic_${Date.now()}_${++callbackId}`;
    const script = document.createElement('script');
    const callbackUrl = new URL(url);
    callbackUrl.searchParams.set('callback', name);
    function cleanup() {
      script.remove();
      signal.removeEventListener('abort', abort);
      // An already-downloaded script may still run after cancellation.
      window[name] = () => {};
      setTimeout(() => { delete window[name]; }, 60000);
    }
    function abort() { cleanup(); reject(signal.reason); }
    window[name] = data => { cleanup(); resolve(data); };
    script.onerror = () => { cleanup(); reject(new Error(libraryError)); };
    signal.addEventListener('abort', abort, { once: true });
    script.src = callbackUrl.href;
    script.async = true;
    document.head.appendChild(script);
  });
}

async function remoteCatalog(endpoint, params, signal) {
  const url = `https://itunes.apple.com/${endpoint}?${params}`;
  const cached = cache.get(url);
  if (signal?.aborted) throw signal.reason;
  if (cached && Date.now() - cached.time < 3600000) return cached.data;
  const timeout = AbortSignal.timeout(18000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let data;
  try {
    let response;
    try { response = await fetch(url, { signal: requestSignal }); }
    catch (err) {
      if (requestSignal.aborted || !(err instanceof TypeError)) throw err;
      data = await jsonp(url, requestSignal);
    }
    if (response) {
      if (!response.ok) throw new Error(libraryError);
      data = await response.json();
    }
    if (!Array.isArray(data?.results)) throw new Error(libraryError);
  } catch (err) {
    if (signal?.aborted) throw signal.reason;
    throw new Error(libraryError);
  }
  if (cache.size >= 200) cache.delete(cache.keys().next().value);
  cache.set(url, { data, time: Date.now() });
  return data;
}

async function localRequest(path, signal) {
  const response = await fetch(`${import.meta.env.BASE_URL}api/${path}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || libraryError);
  return data;
}

export async function searchArtists(query, { signal } = {}) {
  const term = query.trim().slice(0, 100);
  if (term.length < 2) throw new Error('Enter at least two characters to search for an artist.');
  if (import.meta.env.DEV) return localRequest(`artists?q=${encodeURIComponent(term)}`, signal);
  return normalizeArtists(await remoteCatalog('search', artistSearchParams(term), signal));
}

export async function getTracks(artist) {
  if (import.meta.env.DEV) return localRequest(`tracks?${typeof artist === 'object' ? `artistId=${artist.id}` : `artist=${encodeURIComponent(artist)}`}`);
  const { endpoint, params } = trackRequest(artist);
  return normalizeTracks(await remoteCatalog(endpoint, params), artist);
}

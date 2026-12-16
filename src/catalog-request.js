export const LIBRARY_ERROR = 'The music library is taking a break. Please try again in a moment.';
export const RATE_LIMIT_ERROR = 'The music library is receiving too many requests. Please wait a minute and try again.';
export const SEARCH_BLOCKED_ERROR = 'Live artist search is unavailable in this browser. Choose a featured artist or try again later.';
const CACHE_KEY = 'encore-catalog-cache-v1';
const CACHE_TTL = 3600000;
const cache = new Map();
const pending = new Map();
let callbackId = 0;

function abortError(signal) {
  return signal?.reason || new DOMException('The request was canceled.', 'AbortError');
}

// Do not rely on AbortSignal.any(), timeout(), or reason being available on iOS.
function deadline(parent, ms) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, ms);
  if (parent?.aborted) abort();
  else parent?.addEventListener('abort', abort, { once: true });
  return { signal: controller.signal, cleanup() { clearTimeout(timer); parent?.removeEventListener('abort', abort); } };
}

async function fetchJson(url, signal) {
  const request = deadline(signal, 8000);
  try {
    const response = await fetch(url, { signal: request.signal, credentials: 'omit' });
    if (response.status === 429) throw new Error(RATE_LIMIT_ERROR);
    if (response.status === 403 && new URL(url).pathname === '/search') throw Object.assign(new Error(SEARCH_BLOCKED_ERROR), { status: 403 });
    if (!response.ok) throw new Error(LIBRARY_ERROR);
    const data = await response.json();
    if (!Array.isArray(data?.results)) throw new Error(LIBRARY_ERROR);
    return data;
  } finally { request.cleanup(); }
}

function jsonp(url, signal) {
  // The fallback gets its own deadline, even if fetch used its whole timeout.
  const request = deadline(signal, 18000);
  return new Promise((resolve, reject) => {
    if (request.signal.aborted) { request.cleanup(); reject(abortError(signal)); return; }
    const name = `__encoreMusic_${Date.now()}_${++callbackId}`;
    const script = document.createElement('script');
    const callbackUrl = new URL(url);
    callbackUrl.searchParams.set('callback', name);
    let settled = false;
    function finish(error, data) {
      if (settled) return;
      settled = true;
      request.cleanup();
      script.remove();
      request.signal.removeEventListener('abort', abort);
      script.onerror = null;
      // Safari can execute a downloaded callback after its script was removed.
      window[name] = () => {};
      setTimeout(() => { delete window[name]; }, 60000);
      if (error) reject(error); else resolve(data);
    }
    function abort() { finish(signal?.aborted ? abortError(signal) : new Error(LIBRARY_ERROR)); }
    window[name] = data => finish(Array.isArray(data?.results) ? null : new Error(LIBRARY_ERROR), data);
    script.onerror = () => finish(new Error(LIBRARY_ERROR));
    request.signal.addEventListener('abort', abort, { once: true });
    script.src = callbackUrl.href;
    script.async = true;
    document.head.appendChild(script);
  });
}

// Store only catalog metadata, never audio. A small cache survives page refreshes.
function compact(data) {
  const fields = ['artistId', 'artistName', 'primaryGenreName', 'artistLinkUrl', 'artistViewUrl', 'collectionId', 'collectionName', 'trackId', 'trackName', 'previewUrl', 'artworkUrl100', 'trackViewUrl'];
  return { results: data.results.map(item => Object.fromEntries(fields.filter(key => item[key] !== undefined).map(key => [key, item[key]]))) };
}

function readCached(url) {
  let entry = cache.get(url);
  if (!entry) {
    try { entry = JSON.parse(sessionStorage.getItem(CACHE_KEY) || '[]').find(([key]) => key === url)?.[1]; } catch { /* Private browsing may block storage. */ }
  }
  if (entry && Date.now() - entry.time < CACHE_TTL && Array.isArray(entry.data?.results)) {
    cache.set(url, entry);
    return entry.data;
  }
  return null;
}

function saveCached(url, data) {
  cache.delete(url);
  cache.set(url, { time: Date.now(), data: compact(data) });
  for (const [key, entry] of cache) if (Date.now() - entry.time >= CACHE_TTL) cache.delete(key);
  while (cache.size > 12) cache.delete(cache.keys().next().value);
  try {
    const existing = JSON.parse(sessionStorage.getItem(CACHE_KEY) || '[]');
    const merged = new Map(Array.isArray(existing) ? existing.filter(([, entry]) => Date.now() - entry?.time < CACHE_TTL) : []);
    for (const [key, entry] of cache) { merged.delete(key); merged.set(key, entry); }
    sessionStorage.setItem(CACHE_KEY, JSON.stringify([...merged].slice(-12)));
  } catch { /* In-memory caching remains available if storage is blocked or full. */ }
}

export async function requestCatalog(url, signal) {
  if (signal?.aborted) throw abortError(signal);
  const cached = readCached(url);
  if (cached) return cached;
  // Quiz requests have no caller signal and can safely share an in-flight request.
  // Search requests keep their own cancellation so a new query never aborts another caller.
  if (!signal && pending.has(url)) return pending.get(url);
  const task = (async () => {
    let data;
    try { data = await fetchJson(url, signal); }
    catch (error) {
      if (signal?.aborted) throw abortError(signal);
      if (error.message === RATE_LIMIT_ERROR) throw error;
      if (error.status === 403) throw error;
      // Safari can report CORS failures as DOMException, and can return an HTTP
      // error or an unreadable response. All can still succeed through callbacks.
      data = await jsonp(url, signal);
    }
    if (signal?.aborted) throw abortError(signal);
    saveCached(url, data);
    return data;
  })();
  if (!signal) pending.set(url, task);
  try { return await task; }
  finally { if (!signal) pending.delete(url); }
}

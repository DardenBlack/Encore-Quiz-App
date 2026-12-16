import { test } from 'node:test';
import assert from 'node:assert/strict';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) };
}
const catalog = { results: [{ artistId: 42, artistName: 'Example Artist', collectionId: 1775387483, collectionName: 'Alan Wake 2 (Original Soundtrack)', trackId: 1, trackName: 'Example Song', previewUrl: 'https://example.com/1.m4a', unusedProviderField: 'not needed' }] };
function stubStorage(context, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value });
  context.after(() => { if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous); else delete globalThis.sessionStorage; });
}

test('identical in-flight requests share one provider call and metadata survives a page reload', async context => {
  context.mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, json: async () => catalog }));
  stubStorage(context, storage());
  const { requestCatalog } = await import('../src/catalog-request.js?first-page');
  const url = 'https://itunes.apple.com/lookup?id=42';
  const [first, second] = await Promise.all([requestCatalog(url), requestCatalog(url)]);
  assert.deepEqual(first, catalog);
  assert.deepEqual(second, catalog);
  assert.equal(fetch.mock.callCount(), 1);
  const reloaded = await import('../src/catalog-request.js?reloaded-page');
  const cached = await reloaded.requestCatalog(url);
  assert.equal(cached.results[0].trackName, 'Example Song');
  assert.equal(cached.results[0].collectionId, 1775387483);
  assert.equal(cached.results[0].collectionName, 'Alan Wake 2 (Original Soundtrack)');
  assert.equal(cached.results[0].unusedProviderField, undefined);
  assert.equal(fetch.mock.callCount(), 1);
});

test('blocked storage still allows in-memory caching', async context => {
  context.mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 200, json: async () => catalog }));
  stubStorage(context, { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } });
  const { requestCatalog } = await import('../src/catalog-request.js?blocked-storage');
  const url = 'https://itunes.apple.com/lookup?id=43';
  await requestCatalog(url);
  await requestCatalog(url);
  assert.equal(fetch.mock.callCount(), 1);
});

test('cancelled requests do not contact the provider', async context => {
  context.mock.method(globalThis, 'fetch', async () => { throw new Error('Should not run'); });
  const { requestCatalog } = await import('../src/catalog-request.js?cancelled');
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(requestCatalog('https://itunes.apple.com/search?term=cancel', controller.signal), { name: 'AbortError' });
  assert.equal(fetch.mock.callCount(), 0);
});

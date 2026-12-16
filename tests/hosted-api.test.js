import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHostedMusicApi } from '../hosted-api.js';

test('optional hosted API allows the configured frontend, validates requests, and supports batched lookups', async () => {
  let calls = 0;
  const app = createHostedMusicApi({ allowedOrigins: ['https://example.github.io'], fetchMusic: async url => {
    calls++;
    const query = new URL(url).searchParams;
    assert.equal(query.get('id'), '42,43');
    assert.equal(query.get('limit'), '20');
    return { ok: true, json: async () => ({ results: [42, 43, 44].map(id => ({ artistId: id, artistName: `Artist ${id}`, trackId: id, trackName: `Song ${id}`, previewUrl: `https://example.com/${id}.m4a` })) }) };
  } });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const blocked = await fetch(`${base}/api/tracks?artistIds=42,43`, { headers: { Origin: 'https://another.example' } });
    assert.equal(blocked.status, 403);
    assert.equal(calls, 0);
    const invalid = await fetch(`${base}/api/tracks?artistIds=42,invalid`, { headers: { Origin: 'https://example.github.io' } });
    assert.equal(invalid.status, 400);
    assert.equal(calls, 0);
    const response = await fetch(`${base}/api/tracks?artistIds=43,42`, { headers: { Origin: 'https://example.github.io' } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://example.github.io');
    assert.deepEqual((await response.json()).map(t => t.artistId), [42, 43]);
    assert.equal(calls, 1);
    const preflight = await fetch(`${base}/api/tracks`, { method: 'OPTIONS', headers: { Origin: 'https://example.github.io' } });
    assert.equal(preflight.status, 204);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

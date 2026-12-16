import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createMusicRouter } from '../music-api.js';
import { GAME_SOUNDTRACKS } from '../src/game-soundtracks.js';
import { soundtrackSongs } from './soundtrack-fixture.js';

async function withApi(fetchMusic, run) {
  const app = express();
  app.use('/api', createMusicRouter(fetchMusic));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
test('soundtrack API validates game IDs and looks up only their official albums', async () => {
  const games = GAME_SOUNDTRACKS.slice(0, 2);
  let calls = 0;
  await withApi(async url => {
    calls++;
    const params = new URL(url).searchParams;
    assert.equal(new URL(url).pathname, '/lookup');
    assert.deepEqual(new Set(params.get('id').split(',').map(Number)), new Set(games.flatMap(game => game.collectionIds)));
    return { ok: true, json: async () => ({ results: GAME_SOUNDTRACKS.slice(0, 3).flatMap(game => soundtrackSongs(game.collectionIds[0])) }) };
  }, async base => {
    for (const suffix of ['', '?gameIds=', '?gameIds=game:unknown', '?gameIds=1775387483', `?gameIds=${Array(11).fill(games[0].id).join(',')}`]) {
      assert.equal((await fetch(`${base}/api/soundtracks${suffix}`)).status, 400);
    }
    assert.equal(calls, 0);
    const response = await fetch(`${base}/api/soundtracks?gameIds=${games.map(game => game.id).join(',')}`);
    assert.equal(response.status, 200);
    const tracks = await response.json();
    assert.equal(tracks.length, 32);
    assert.deepEqual(new Set(tracks.map(track => track.artistId)), new Set(games.map(game => game.id)));
    await fetch(`${base}/api/soundtracks?gameIds=${games.map(game => game.id).join(',')}`);
    assert.equal(calls, 1);
  });
});
test('artist search forwards the query, returns canonical IDs, and caches results', async () => {
  let calls = 0;
  await withApi(async url => {
    calls++;
    const query = new URL(url).searchParams;
    assert.equal(query.get('entity'), 'musicArtist');
    assert.equal(query.get('term'), 'Björk');
    return { ok: true, json: async () => ({ results: [{ artistId: 42, artistName: 'Björk', primaryGenreName: 'Alternative' }, { artistId: 42, artistName: 'Björk' }, { artistName: 'Missing ID' }] }) };
  }, async base => {
    const response = await fetch(`${base}/api/artists?q=${encodeURIComponent('Björk')}`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [{ id: 42, name: 'Björk', genre: 'Artist' }]);
    await fetch(`${base}/api/artists?q=${encodeURIComponent('Björk')}`);
    assert.equal(calls, 1);
  });
});
test('solo lookup uses the selected artist ID and excludes other artists and nonplayable tracks', async () => {
  await withApi(async url => {
    const parsed = new URL(url);
    assert.equal(parsed.pathname, '/lookup');
    assert.equal(parsed.searchParams.get('id'), '42');
    return { ok: true, json: async () => ({ results: [
      { artistId: 42, artistName: 'Chosen Artist' },
      { trackId: 1, artistId: 42, artistName: 'Chosen Artist', trackName: 'Correct song', previewUrl: 'https://example.com/1.m4a' },
      { trackId: 2, artistId: 43, artistName: 'Chosen Artist Tribute', trackName: 'Wrong artist', previewUrl: 'https://example.com/2.m4a' },
      { trackId: 3, artistId: 42, artistName: 'Chosen Artist', trackName: 'No preview' },
    ] }) };
  }, async base => {
    const response = await fetch(`${base}/api/tracks?artistId=42`);
    const tracks = await response.json();
    assert.equal(response.status, 200);
    assert.equal(tracks.length, 1);
    assert.equal(tracks[0].artistId, 42);
    assert.equal(tracks[0].title, 'Correct song');
  });
});
test('invalid input does not contact the provider and provider failures return recoverable errors', async () => {
  let calls = 0;
  await withApi(async () => { calls++; throw new Error('offline'); }, async base => {
    assert.equal((await fetch(`${base}/api/artists?q=a`)).status, 400);
    assert.equal((await fetch(`${base}/api/tracks?artistId=abc`)).status, 400);
    assert.equal((await fetch(`${base}/api/tracks?artistId=`)).status, 400);
    assert.equal(calls, 0);
    assert.equal((await fetch(`${base}/api/artists?q=Adele`)).status, 502);
    assert.equal((await fetch(`${base}/api/tracks?artistId=42`)).status, 502);
    assert.equal(calls, 2);
  });
});

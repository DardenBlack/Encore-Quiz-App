import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAME_SOUNDTRACKS, gameSoundtrack } from '../src/game-soundtracks.js';
import { soundtrackRequest, normalizeSoundtracks } from '../src/game-catalog.js';
import { makeQuestions } from '../src/quiz.js';
import { readWishlist } from '../src/wishlist.js';
import { soundtrackSongs } from './soundtrack-fixture.js';

test('soundtrack lookup is restricted to selected official albums and uses game names', () => {
  const games = GAME_SOUNDTRACKS.slice(0, 3);
  const params = soundtrackRequest(games);
  assert.deepEqual(new Set(params.get('id').split(',').map(Number)), new Set(games.flatMap(game => game.collectionIds)));
  assert.equal(params.get('entity'), 'song');
  const raw = GAME_SOUNDTRACKS.slice(0, 4).flatMap(game => soundtrackSongs(game.collectionIds[0]));
  raw.push({ ...raw[0], previewUrl: undefined });
  const tracks = normalizeSoundtracks({ results: raw }, games);
  assert.equal(tracks.length, 48);
  assert.deepEqual(new Set(tracks.map(track => track.artist)), new Set(games.map(game => game.name)));
  assert.ok(tracks.every(track => track.composer === 'Original Composer' && track.artwork.includes('300x300bb')));
  assert.throws(() => normalizeSoundtracks({}, games), /invalid response/);
});

test('shared soundtrack titles remain distinct game answers with exactly one correct ID', () => {
  const games = GAME_SOUNDTRACKS.slice(0, 10);
  const tracks = normalizeSoundtracks({ results: games.map(game => soundtrackSongs(game.collectionIds[0])[0]) }, games);
  const questions = makeQuestions(tracks, { balanced: true });
  assert.equal(questions.length, 10);
  assert.equal(new Set(questions.map(question => question.artist)).size, 10);
  for (const question of questions) {
    assert.equal(question.title, 'Main Theme');
    assert.equal(new Set(question.options.map(option => option.id)).size, 4);
    assert.equal(question.options.filter(option => option.id === question.id).length, 1);
    assert.equal(new Set(question.options.map(option => option.artist)).size, 4);
  }
});

test('saved games retain canonical album identities alongside saved artists', () => {
  const game = gameSoundtrack('Alan Wake 2');
  const stored = [{ id: game.id, name: 'Tampered name', collectionIds: [123] }, { id: 42, name: 'Artist' }, { id: 'game:unknown', name: 'Fake' }];
  assert.deepEqual(readWishlist({ getItem: () => JSON.stringify(stored) }), [game, { id: 42, name: 'Artist', genre: 'Artist' }]);
});

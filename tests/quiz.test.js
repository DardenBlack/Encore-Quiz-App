import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeQuestions, songKey, shuffle } from '../src/quiz.js';
import { readWishlist } from '../src/wishlist.js';
const tracks = Array.from({ length: 18 }, (_, i) => ({ id: i, title: `Song ${i}`, artist: `Artist ${i % 3}`, artwork: `https://example.com/cover-${i}.jpg`, preview: `https://example.com/${i}.m4a` }));
test('quiz has ten distinct songs and exactly four unique choices with one correct title', () => {
  for (let attempt = 0; attempt < 100; attempt++) {
    const questions = makeQuestions(tracks);
    assert.equal(questions.length, 10);
    assert.equal(new Set(questions.map(q => q.id)).size, 10);
    for (const q of questions) {
      assert.equal(new Set(q.options.map(o => o.title)).size, 4);
      assert.equal(q.options.filter(o => o.title === q.title).length, 1);
      for (const option of q.options) {
        const source = tracks.find(t => t.id === option.id);
        assert.deepEqual(option, { id: source.id, title: source.title, artist: source.artist, artwork: source.artwork });
      }
    }
  }
});
test('remastered and live versions do not repeat the same song', () => {
  const questions = makeQuestions([...tracks, { ...tracks[0], title: 'Song 0 (Remastered)' }, { ...tracks[0], title: 'Song 0 [Live]' }]);
  assert.equal(new Set(questions.map(q => songKey(q.title))).size, 10);
});
test('not enough tracks produces an actionable error', () => {
  assert.throws(() => makeQuestions(tracks.slice(0, 9)), /10 playable songs/);
});
test('shuffling preserves input without mutating it', () => {
  const original = [1, 2, 3, 4];
  assert.deepEqual(shuffle(original).sort(), original);
  assert.deepEqual(original, [1, 2, 3, 4]);
});
test('wishlist mix balances artists even when catalogs have very different sizes', () => {
  const catalog = [
    ...Array.from({ length: 100 }, (_, i) => ({ id: i, artistId: 1, title: `Large catalog ${i}` })),
    ...Array.from({ length: 10 }, (_, i) => ({ id: 100 + i, artistId: 2, title: `Small catalog ${i}` })),
  ];
  for (let i = 0; i < 50; i++) {
    const questions = makeQuestions(catalog, { balanced: true });
    assert.equal(questions.filter(q => q.artistId === 1).length, 5);
    assert.equal(questions.filter(q => q.artistId === 2).length, 5);
    for (const q of questions) assert.equal(new Set(q.options.map(o => o.title)).size, 4);
  }
});
test('wishlist mix uses every available artist and fills gaps from the others', () => {
  const catalog = [...tracks.map(t => ({ ...t, artistId: 1 })), { id: 99, artistId: 2, title: 'Only song' }];
  const questions = makeQuestions(catalog, { balanced: true });
  assert.equal(questions.length, 10);
  assert.equal(questions.filter(q => q.artistId === 2).length, 1);
  assert.equal(new Set(questions.map(q => q.id)).size, 10);
});
test('saved wishlist validates storage and deduplicates by artist ID', () => {
  const read = value => readWishlist({ getItem: () => value });
  assert.deepEqual(read('bad json'), []);
  assert.deepEqual(read('{}'), []);
  assert.deepEqual(read('null'), []);
  assert.deepEqual(read('[null, {"id":0,"name":"bad"}, {"id":1,"name":""}]'), []);
  assert.deepEqual(read('[{"id":1,"name":"Adele"},{"id":1,"name":"Adele"}]'), [{ id: 1, name: 'Adele', genre: 'Artist' }]);
  assert.deepEqual(readWishlist({ getItem() { throw new Error('blocked'); } }), []);
  assert.deepEqual(readWishlist({ getItem: () => null }), []);
});

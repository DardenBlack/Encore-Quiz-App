import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAME_GENRE, gameSoundtrack } from '../src/game-soundtracks.js';
import { GENRES } from '../src/genre-catalog.js';
import { FEATURED_ARTISTS, featuredArtist } from '../src/featured-artists.js';
import { trackRequest, normalizeTracks } from '../src/music-catalog.js';
import { translate } from '../src/translations.js';

test('all sixteen explicit genre lineups have around thirty unique, identified artists and Ukrainian labels', () => {
  assert.equal(Object.keys(GENRES).length, 16);
  assert.equal(new Set(FEATURED_ARTISTS.map(a => a.id)).size, FEATURED_ARTISTS.length);
  for (const [genre, names] of Object.entries(GENRES)) {
    const expected = genre === 'Modern rock' ? 31 : 30;
    assert.equal(names.length, expected, genre);
    assert.equal(new Set(names).size, expected, genre);
    const artists = names.map(name => genre === GAME_GENRE ? gameSoundtrack(name) : featuredArtist(name));
    assert.equal(new Set(artists.map(a => a.id)).size, expected, genre);
    for (const artist of artists) {
      if (genre === GAME_GENRE) assert.ok(artist.collectionIds.every(Number.isSafeInteger), artist.name);
      else assert.ok(Number.isSafeInteger(artist.id) && artist.id > 0, artist.name);
      assert.ok(artist.genre, artist.name);
    }
    assert.notEqual(translate('ua', genre), genre);
  }
  assert.ok(GENRES['Modern rock'].includes('Three Days Grace'));
});

test('one batched lookup retrieves a mixed quiz and excludes other artists', () => {
  const artists = GENRES['Country'].slice(0, 10).map(featuredArtist);
  const { endpoint, params } = trackRequest(artists);
  assert.equal(endpoint, 'lookup');
  assert.equal(params.get('id').split(',').length, 10);
  assert.equal(params.get('limit'), '20');
  const songs = artists.map((artist, i) => ({ artistId: artist.id, artistName: artist.name, trackId: i, trackName: `Song ${i}`, previewUrl: `https://example.com/${i}.m4a` }));
  const result = normalizeTracks({ results: [...songs, { ...songs[0], artistId: 999, trackName: 'Another artist' }] }, artists);
  assert.equal(result.length, 10);
  assert.deepEqual(new Set(result.map(t => t.artistId)), new Set(artists.map(a => a.id)));
});

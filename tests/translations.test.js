import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGUAGE_KEY, readLanguage, translate } from '../src/translations.js';

test('English is the default and only a saved UA preference enables Ukrainian', () => {
  for (const saved of [null, '', 'uk', 'fr', 'en']) assert.equal(readLanguage({ getItem: () => saved }), 'en');
  assert.equal(readLanguage({ getItem(key) { assert.equal(key, LANGUAGE_KEY); return 'ua'; } }), 'ua');
  assert.equal(readLanguage({ getItem() { throw new Error('Storage is blocked'); } }), 'en');
});

test('translation preserves song and artist names while interpolating interface text', () => {
  assert.equal(translate('ua', 'Save {artist} to wishlist', { artist: 'Arctic Monkeys' }), 'Зберегти Arctic Monkeys до улюблених');
  assert.equal(translate('ua', 'ROUND {round} OF 10', { round: 4 }), 'РАУНД 4 ІЗ 10');
  assert.equal(translate('en', 'ROUND {round} OF 10', { round: 4 }), 'ROUND 4 OF 10');
  assert.equal(translate('ua', 'Arctic Monkeys'), 'Arctic Monkeys');
  assert.equal(translate('ua', ''), '');
});

test('stored error descriptors can be rendered in either language', () => {
  const message = { key: '{artist} saved to your wishlist.', values: { artist: 'Adele' } };
  assert.equal(translate('ua', message), 'Adele додано до улюблених.');
  assert.equal(translate('en', message), 'Adele saved to your wishlist.');
});

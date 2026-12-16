import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { FEATURED_ARTISTS } from '../../src/featured-artists.js';
import { soundtrackSongs } from '../soundtrack-fixture.js';
import { GENRES } from '../../src/genre-catalog.js';
import { completeGameQuiz } from '../game-quiz-flow.js';

const artists = [{ artistId: 101, artistName: 'Adele', primaryGenreName: 'Pop' }, { artistId: 202, artistName: 'Aurora', primaryGenreName: 'Alternative' }];
function songs(artist) {
  return Array.from({ length: 16 }, (_, i) => ({
    trackId: artist.artistId * 100 + i,
    artistId: artist.artistId,
    artistName: artist.artistName,
    trackName: `${artist.artistName} Song ${i}`,
    previewUrl: `https://example.com/${artist.artistId * 100 + i}.m4a`,
    trackViewUrl: 'https://music.apple.com/',
    // Missing provider artwork exercises the repository-relative placeholder.
  }));
}
function catalog(url) {
  const query = new URL(url).searchParams;
  if (query.get('entity') === 'musicArtist') return { results: artists.filter(a => a.artistName.toLowerCase().includes(query.get('term').toLowerCase())) };
  if (query.get('id')?.includes(',')) return { results: query.get('id').split(',').flatMap(id => catalog(`https://itunes.apple.com/lookup?id=${id}`).results) };
  const soundtrack = soundtrackSongs(Number(query.get('id')));
  if (soundtrack.length) return { results: soundtrack };
  const featured = FEATURED_ARTISTS.find(a => String(a.id) === query.get('id'));
  const artist = artists.find(a => String(a.artistId) === query.get('id')) || (featured && { artistId: featured.id, artistName: featured.name }) || { artistId: 303, artistName: query.get('term') };
  return { results: songs(artist) };
}

test.beforeEach(async ({ page }) => {
  await page.route('https://itunes.apple.com/**', route => route.fulfill({ json: catalog(route.request().url()), headers: { 'access-control-allow-origin': '*' } }));
  await page.addInitScript(() => {
    window.__players = [];
    window.Audio = class {
      constructor(src) { this.src = src; this.currentTime = 0; window.__players.push(this); }
      play() { this.onplaying?.(); return Promise.resolve(); }
      pause() { this.onpause?.(); }
      removeAttribute() {}
      load() {}
    };
  });
});

test('game OST selections complete, replay, and persist on GitHub Pages', async ({ page }) => completeGameQuiz({ page }, '/music-quiz/'));

test('game genre and selection controls are translated to Ukrainian', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('encore-language', 'ua'));
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /Знайди свою хвилю/ }).click();
  await page.getByRole('button', { name: /Саундтреки відеоігор/ }).click();
  await expect(page.getByRole('checkbox', { name: 'Вибрати всі ігри' })).toBeChecked();
  await expect(page.locator('.genre-lineup summary')).toContainText('Добірка ігор');
  await expect(page.getByRole('checkbox', { name: 'Alan Wake 2', exact: true })).toBeVisible();
});

test('static build renders at a domain root and a repository path with working local assets', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  for (const prefix of ['/', '/music-quiz/']) {
    await page.goto(prefix);
    await expect(page.getByRole('heading', { name: 'You know the song. But can you name it?' })).toBeVisible();
    const favicon = await page.locator('link[rel="icon"]').evaluate(el => el.href);
    expect(new URL(favicon).pathname).toBe(`${prefix}favicon.svg`);
    expect((await request.get(favicon)).status()).toBe(200);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Let’s play' })).toBeVisible();
  }
  expect(errors).toEqual([]);
  expect(existsSync('dist/.nojekyll')).toBe(true);
});

test('repository deployment searches artists, persists wishlist, completes a mixed quiz, and loads covers without a backend', async ({ page }) => {
  const localApiRequests = [];
  page.on('request', req => { if (req.url().includes('localhost:4173') && req.url().includes('/api/')) localApiRequests.push(req.url()); });
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: 'Artist wishlist, 0 saved' }).click();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await page.getByRole('button', { name: 'Save Adele to wishlist' }).click();
  await page.getByPlaceholder('Search any artist…').fill('Aurora');
  await page.getByRole('button', { name: 'Save Aurora to wishlist' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Artist wishlist, 2 saved' }).click();
  await page.getByRole('button', { name: 'Play wishlist mix', exact: true }).last().click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`ROUND ${i + 1} OF 10`)).toBeVisible();
    if (i === 0) {
      await expect(page.locator('.answer-cover')).toHaveCount(4);
      for (const cover of await page.locator('.answer-cover').all()) {
        await expect(cover).toHaveJSProperty('complete', true);
        expect(await cover.evaluate(el => el.naturalWidth)).toBeGreaterThan(0);
        expect(await cover.evaluate(el => new URL(el.src).pathname)).toBe('/music-quiz/album-placeholder.svg');
      }
    }
    const title = await page.evaluate(() => {
      const id = Number(window.__players.at(-1).src.match(/\/(\d+)\.m4a/)[1]);
      return `${id < 20000 ? 'Adele' : 'Aurora'} Song ${id % 100}`;
    });
    await page.locator('.answer').filter({ has: page.getByText(title, { exact: true }) }).click();
  }
  await expect(page.locator('.result-score strong')).toHaveText('10/ 10');
  await expect(page.locator('.result-row')).toHaveCount(10);
  await page.getByRole('button', { name: 'My activity' }).click();
  await expect(page.locator('.history-list')).toContainText('Your wishlist mix');
  expect(localApiRequests).toEqual([]);
});

test('static solo quiz falls back to iTunes callbacks if cross-origin fetch is unavailable', async ({ page }) => {
  const callbacks = [];
  await page.route('https://itunes.apple.com/**', route => {
    const url = new URL(route.request().url());
    const callback = url.searchParams.get('callback');
    if (!callback) return route.abort('failed');
    callbacks.push(callback);
    return route.fulfill({ contentType: 'text/javascript', body: `${callback}(${JSON.stringify(catalog(url))});` });
  });
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /The artist quiz/ }).click();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await page.getByRole('button', { name: 'Select Adele', exact: true }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.quiz-top')).toContainText('Adele');
  expect(callbacks.length).toBe(2);
  expect(await page.locator('script[src*="callback="]').count()).toBe(0);
});

test('random and playlist quizzes start from the static build', async ({ page }) => {
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.answer-artist')).toHaveCount(4);
  await page.getByRole('button', { name: 'Leave quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Leave this quiz', exact: true }).click();
  await page.getByRole('button', { name: /Find your frequency/ }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.answer-artist')).toHaveCount(4);
});

test('UA language persists and translated playlists work under a repository path', async ({ page }) => {
  await page.goto('/music-quiz/');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ua');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Мова' })).toHaveValue('ua');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await page.getByRole('button', { name: /Знайди свою хвилю/ }).click();
  await page.getByRole('button', { name: /Класика року/ }).click();
  const request = page.waitForRequest(req => req.url().startsWith('https://itunes.apple.com/lookup?') && new URL(req.url()).searchParams.get('id')?.split(',').length === 10);
  await page.getByRole('button', { name: 'Почати вікторину' }).click();
  await request;
  await expect(page.getByText('РАУНД 1 ІЗ 10')).toBeVisible();
  await expect(page.locator('.quiz-top')).toContainText('Класика року');
  await expect(page.locator('.answer-artist')).toHaveCount(4);
});

test('genre picker exposes sixteen lineups, supports saving artists, and batches the selected genre', async ({ page }) => {
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /Find your frequency/ }).click();
  await expect(page.locator('.genre-options>button')).toHaveCount(16);
  await page.getByRole('button', { name: /K-pop/ }).click();
  await expect(page.locator('.genre-artist-list>li')).toHaveCount(30);
  await expect(page.locator('.genre-artist-list')).toContainText('BTS');
  await page.getByRole('button', { name: 'Save BTS to wishlist', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove BTS from wishlist', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const request = page.waitForRequest(req => req.url().startsWith('https://itunes.apple.com/lookup?'));
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  const url = new URL((await request).url());
  const selectedIds = url.searchParams.get('id').split(',').map(Number);
  const allowedIds = new Set(FEATURED_ARTISTS.filter(a => GENRES['K-pop'].includes(a.name)).map(a => a.id));
  expect(selectedIds.length).toBe(10);
  expect(selectedIds.every(id => allowedIds.has(id))).toBe(true);
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.quiz-top')).toContainText('K-pop');
});

test('older iOS timeout APIs and Safari DOMException failures still recover through callbacks', async ({ page }) => {
  const callbacks = [];
  await page.addInitScript(() => {
    Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined });
    Object.defineProperty(AbortSignal, 'timeout', { configurable: true, value: undefined });
    const originalFetch = window.fetch;
    window.fetch = (url, options) => String(url).startsWith('https://itunes.apple.com/')
      ? Promise.reject(new DOMException('Load failed', 'NetworkError'))
      : originalFetch(url, options);
  });
  await page.route('https://itunes.apple.com/**', route => {
    const url = new URL(route.request().url());
    const callback = url.searchParams.get('callback');
    callbacks.push(callback);
    return route.fulfill({ contentType: 'text/javascript', body: `${callback}(${JSON.stringify(catalog(url))});` });
  });
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /The artist quiz/ }).click();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await page.getByRole('button', { name: 'Select Adele', exact: true }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  expect(callbacks).toHaveLength(2);
  expect(callbacks.every(Boolean)).toBe(true);
});

test('a stalled fetch gives the callback fallback a fresh timeout', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    window.__stalledSearches = 0;
    const originalFetch = window.fetch;
    window.fetch = (url, options) => {
      if (String(url).includes('itunes.apple.com/search?') && String(url).includes('musicArtist')) {
        window.__stalledSearches++;
        return new Promise((_, reject) => options.signal.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')), { once: true }));
      }
      return originalFetch(url, options);
    };
  });
  await page.route('https://itunes.apple.com/**', route => {
    const url = new URL(route.request().url());
    const callback = url.searchParams.get('callback');
    return callback ? route.fulfill({ contentType: 'text/javascript', body: `${callback}(${JSON.stringify(catalog(url))});` }) : route.fulfill({ json: catalog(url), headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /The artist quiz/ }).click();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await expect.poll(() => page.evaluate(() => window.__stalledSearches)).toBe(1);
  await page.clock.fastForward(8100);
  await page.getByRole('button', { name: 'Select Adele', exact: true }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
});

test('metadata cache avoids repeat provider requests after refresh', async ({ page }) => {
  let requests = 0;
  await page.route('https://itunes.apple.com/**', route => {
    requests++;
    return route.fulfill({ json: catalog(route.request().url()), headers: { 'access-control-allow-origin': '*' } });
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto('/music-quiz/');
    await page.getByRole('button', { name: /The artist quiz/ }).click();
    await page.getByPlaceholder('Search any artist…').fill('Adele');
    await page.getByRole('button', { name: 'Select Adele', exact: true }).click();
    await page.getByRole('button', { name: 'Start the quiz' }).click();
    await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  }
  expect(requests).toBe(2);
});

test('provider throttling produces an actionable message without hammering the callback endpoint', async ({ page }) => {
  let requests = 0;
  await page.route('https://itunes.apple.com/**', route => {
    requests++;
    return route.fulfill({ status: 429, json: {}, headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /The artist quiz/ }).click();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await expect(page.getByRole('alert')).toContainText('Please wait a minute');
  expect(requests).toBe(1);
});

test('mobile search HTTP 403 still allows featured artists and all built-in quiz modes through lookups', async ({ page }) => {
  let searchRequests = 0;
  await page.route('https://itunes.apple.com/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/search') {
      searchRequests++;
      return route.fulfill({ status: 403, body: '', headers: { 'access-control-allow-origin': '*' } });
    }
    return route.fulfill({ json: catalog(url), headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /The artist quiz/ }).click();
  await page.getByPlaceholder('Search any artist…').fill('Radiohead');
  await page.getByRole('button', { name: 'Select Radiohead', exact: true }).click();
  await expect(page.getByText('Live search is unavailable. Showing matching featured artists.')).toBeVisible();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await page.getByRole('button', { name: 'Leave quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Leave this quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  expect(searchRequests).toBe(1);
});

test('Modern rock lets players select a subset or all artists and preserves the subset for replay', async ({ page }) => {
  await page.goto('/music-quiz/');
  await page.getByRole('button', { name: /Find your frequency/ }).click();
  await page.getByRole('button', { name: /Modern rock/ }).click();
  await expect(page.locator('.genre-artist-list>li')).toHaveCount(31);
  await expect(page.locator('.genre-artist-list input:checked')).toHaveCount(31);
  await expect(page.getByRole('checkbox', { name: 'Select all artists' })).toBeChecked();
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await expect(page.locator('.genre-artist-list input:checked')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start the quiz' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Muse', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Foo Fighters', exact: true }).check();
  await expect(page.getByText('2 of 31 selected')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Select all artists' })).toHaveJSProperty('indeterminate', true);
  await page.screenshot({ path: `test-results/modern-rock-selection-${test.info().project.name}.png` });
  const request = page.waitForRequest(req => req.url().startsWith('https://itunes.apple.com/lookup?'));
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  const selected = new URL((await request).url()).searchParams.get('id').split(',').map(Number);
  expect(selected).toEqual([1093360, 6906197]);
  for (let round = 1; round <= 10; round++) {
    await expect(page.getByText(`ROUND ${round} OF 10`)).toBeVisible();
    const choices = await page.locator('.answer-artist').allTextContents();
    expect(choices.every(name => name === 'Muse' || name === 'Foo Fighters')).toBe(true);
    await page.getByRole('button', { name: 'Skip this song' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Your track record' })).toBeVisible();
  await page.getByRole('button', { name: 'Play again', exact: true }).click();
  await expect(page.getByText('2 of 31 selected')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Muse', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Foo Fighters', exact: true })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Select all artists' }).check();
  await expect(page.locator('.genre-artist-list input:checked')).toHaveCount(31);
  await expect(page.getByText('31 of 31 selected')).toBeVisible();
});

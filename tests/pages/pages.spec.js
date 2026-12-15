import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';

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
  const artist = artists.find(a => String(a.artistId) === query.get('id')) || { artistId: 303, artistName: query.get('term') };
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
  const request = page.waitForRequest(req => req.url().startsWith('https://itunes.apple.com/search?') && new URL(req.url()).searchParams.get('term') === 'Queen');
  await page.getByRole('button', { name: 'Почати вікторину' }).click();
  await request;
  await expect(page.getByText('РАУНД 1 ІЗ 10')).toBeVisible();
  await expect(page.locator('.quiz-top')).toContainText('Класика року');
  await expect(page.locator('.answer-artist')).toHaveCount(4);
});

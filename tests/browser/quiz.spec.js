import { test, expect } from '@playwright/test';
const tracks = Array.from({ length: 20 }, (_, i) => ({ id: i, title: `Test Song ${i}`, artist: `Test Artist ${i % 3}`, preview: `https://example.com/${i}.m4a`, artwork: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="${['#8d9d7e', '#df987a', '#aa96b5'][i % 3]}"/><text x="36" y="58" fill="white" font-size="30">${i}</text></svg>`)}`, url: 'https://music.apple.com/' }));
const artists = [{ id: 101, name: 'Adele', genre: 'Pop' }, { id: 202, name: 'Aurora', genre: 'Alternative' }];
test.beforeEach(async ({ page }) => {
  await page.route('**/api/artists?**', route => {
    const query = new URL(route.request().url()).searchParams.get('q').toLowerCase();
    return route.fulfill({ json: artists.filter(a => a.name.toLowerCase().includes(query)) });
  });
  await page.route('**/api/tracks?**', route => route.fulfill({ json: tracks }));
  await page.addInitScript(() => {
    window.__players = [];
    class FakeAudio {
      constructor(src) { this.src = src; this.currentTime = 0; this.muted = false; window.__players.push(this); }
      play() { this.onplaying?.(); return Promise.resolve(); }
      pause() { this.onpause?.(); }
      removeAttribute() {}
      load() {}
    }
    window.Audio = FakeAudio;
  });
});
test('complete ten rounds with correct feedback, score, result review, and persistent history', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.answer')).toHaveCount(4);
  for (const answer of await page.locator('.answer').all()) {
    const title = await answer.locator('.answer-title').innerText();
    const track = tracks.find(t => t.title === title);
    await expect(answer.locator('.answer-artist')).toHaveText(track.artist);
    await expect(answer.locator('.answer-cover')).toHaveAttribute('src', track.artwork);
  }
  await page.screenshot({ path: 'test-results/encore-answer-covers-desktop.png', fullPage: true });
  await page.evaluate(() => { const p = window.__players.at(-1); p.currentTime = 10.2; p.ontimeupdate(); });
  await expect(page.getByLabel('Play 10-second clip')).toBeVisible();
  await expect(page.getByText('10 / 10s')).toBeVisible();
  await page.getByLabel('Play 10-second clip').click();
  await expect(page.getByLabel('Pause clip')).toBeVisible();
  await page.getByLabel('Mute', { exact: true }).click();
  expect(await page.evaluate(() => window.__players.at(-1).muted)).toBe(true);
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`ROUND ${i + 1} OF 10`)).toBeVisible();
    // Correct song is intentionally hidden in the UI; tests use a known fixture preview identifier.
    const title = await page.evaluate(() => {
      const preview = window.__players.at(-1).src;
      return `Test Song ${preview.match(/\/(\d+)\.m4a/)[1]}`;
    });
    await page.locator('.answer').filter({ has: page.getByText(title, { exact: true }) }).click();
    await expect(page.locator('.answer.right-answer')).toHaveCount(1);
    await expect(page.locator('.answer:disabled')).toHaveCount(4);
  }
  await expect(page.getByText('You know your music.')).toBeVisible();
  await expect(page.locator('.result-row')).toHaveCount(10);
  await expect(page.locator('.result-score strong')).toHaveText('10/ 10');
  await page.reload();
  await page.getByRole('button', { name: 'My activity' }).click();
  await expect(page.locator('.history-list')).toContainText('The random mix');
  await expect(page.locator('.history-list b')).toHaveText('10/10');
});
test('artist setup, error recovery, genre selection, and mobile layout', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto('/');
  await page.screenshot({ path: 'test-results/encore-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.screenshot({ path: 'test-results/encore-mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: /The artist quiz/ }).click();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await page.getByRole('button', { name: 'Select Adele', exact: true }).click();
  await page.route('**/api/tracks?**', route => route.fulfill({ status: 502, json: { error: 'The music library is taking a break. Please try again in a moment.' } }));
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByRole('alert')).toContainText('taking a break');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: /Find your frequency/ }).click();
  await page.getByRole('button', { name: /Rock classics/ }).click();
  await expect(page.getByRole('button', { name: /Rock classics/ })).toHaveClass('selected');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.route('**/api/tracks?**', route => route.fulfill({ json: tracks }));
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.answer-cover')).toHaveCount(4);
  await expect(page.locator('.answer-artist')).toHaveCount(4);
});
test('catalog search selects a canonical artist for a solo quiz, with empty results and search recovery', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /The artist quiz/ }).click();
  await expect(page.getByRole('button', { name: 'Start the quiz' })).toBeDisabled();
  await page.getByPlaceholder('Search any artist…').fill('nonexistent');
  await expect(page.getByText('No artists found. Try another name or spelling.')).toBeVisible();
  let fail = true;
  await page.route('**/api/artists?**', route => fail ? route.fulfill({ status: 502, json: { error: 'Search is temporarily unavailable.' } }) : route.fulfill({ json: artists.filter(a => a.name.toLowerCase().includes(new URL(route.request().url()).searchParams.get('q').toLowerCase())) }));
  await page.getByPlaceholder('Search any artist…').fill('Aurora');
  await expect(page.getByRole('alert')).toContainText('temporarily unavailable');
  fail = false;
  await page.getByRole('button', { name: 'Retry search' }).click();
  await page.getByRole('button', { name: 'Select Aurora', exact: true }).click();
  const request = page.waitForRequest('**/api/tracks?artistId=202');
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await request;
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.quiz-top')).toContainText('Aurora');
  await expect(page.locator('.answer-cover')).toHaveCount(0);
  await expect(page.locator('.answer-artist')).toHaveCount(0);
  await page.getByRole('button', { name: 'Artist wishlist, 0 saved' }).click();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await page.getByRole('button', { name: 'Select Adele', exact: true }).click();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.locator('.quiz-top')).toContainText('Aurora');
  const correctTitle = await page.evaluate(() => `Test Song ${window.__players.at(-1).src.match(/\/(\d+)\.m4a/)[1]}`);
  await page.keyboard.press('1');
  await expect(page.locator('.answer:disabled')).toHaveCount(4);
  await expect(page.locator('.answer.right-answer .answer-title')).toHaveText(correctTitle);
});
test('wishlist persists, can remove artists, starts solo quizzes and makes a balanced ten-song mix', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/tracks?**', route => {
    const query = new URL(route.request().url()).searchParams;
    const ids = (query.get('artistIds') || query.get('artistId')).split(',').map(Number);
    return route.fulfill({ json: ids.flatMap(artistId => { const artist = artists.find(a => a.id === artistId); return tracks.map((t, i) => ({ ...t, id: artistId * 100 + i, artistId, artist: artist.name, title: `${artist.name} Song ${i}`, preview: `https://example.com/${artistId * 100 + i}.m4a` })); }) });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Artist wishlist, 0 saved' }).click();
  await expect(page.getByRole('button', { name: 'Play wishlist mix' })).toBeDisabled();
  await page.getByPlaceholder('Search any artist…').fill('Adele');
  await page.getByRole('button', { name: 'Save Adele to wishlist' }).click();
  await page.getByPlaceholder('Search any artist…').fill('Aurora');
  await page.getByRole('button', { name: 'Save Aurora to wishlist' }).click();
  await expect(page.locator('.saved-artist')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/encore-wishlist-mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.reload();
  await page.getByRole('button', { name: 'Artist wishlist, 2 saved' }).click();
  await expect(page.locator('.saved-artist')).toHaveCount(2);
  await page.getByRole('button', { name: 'Play solo quiz for Adele' }).click();
  await expect(page.locator('.selected-artist')).toContainText('Adele');
  const soloRequest = page.waitForRequest('**/api/tracks?artistId=101');
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await soloRequest;
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await page.getByRole('button', { name: 'Leave quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Leave this quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Artist wishlist, 2 saved' }).click();
  await page.getByRole('button', { name: 'Play wishlist mix', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Your artists. Your mix.' })).toBeVisible();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`ROUND ${i + 1} OF 10`)).toBeVisible();
    await expect(page.locator('.answer-cover')).toHaveCount(4);
    for (const answer of await page.locator('.answer').all()) {
      const title = await answer.locator('.answer-title').innerText();
      await expect(answer.locator('.answer-artist')).toHaveText(title.split(' Song ')[0]);
    }
    if (i === 0) {
      await page.screenshot({ path: 'test-results/encore-answer-covers-mobile.png', fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }
    await page.getByRole('button', { name: 'Skip this song' }).click();
  }
  await expect(page.getByText('Your track record')).toBeVisible();
  await expect(page.locator('.result-row')).toHaveCount(10);
  await expect(page.locator('.track-info>span').filter({ hasText: /^Adele$/ })).toHaveCount(5);
  await expect(page.locator('.track-info>span').filter({ hasText: /^Aurora$/ })).toHaveCount(5);
  await page.getByRole('button', { name: 'My activity' }).click();
  await expect(page.locator('.history-list')).toContainText('Your wishlist mix');
  await expect(page.locator('.history-list')).toContainText('Wishlist quiz');
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: 'Artist wishlist, 2 saved' }).click();
  await page.getByRole('button', { name: 'Remove Adele from wishlist' }).click();
  await page.getByRole('button', { name: 'Remove Aurora from wishlist' }).click();
  await expect(page.locator('.saved-artist')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Play wishlist mix' })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Artist wishlist, 0 saved' })).toBeVisible();
});
test('wishlist mix shows a recoverable error if a saved artist has no available previews', async ({ page }) => {
  await page.addInitScript(items => localStorage.setItem('encore-wishlist', JSON.stringify(items)), artists);
  await page.route('**/api/tracks?**', route => route.fulfill({ json: [] }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Play wishlist mix', exact: true }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByRole('alert')).toContainText('No playable previews');
  await expect(page.getByRole('button', { name: 'Edit artist wishlist' })).toBeEnabled();
});
test('skips count as incorrect and leaving does not save an unfinished quiz', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await page.getByRole('button', { name: 'Skip this song' }).click();
  await expect(page.getByText('ROUND 2 OF 10')).toBeVisible();
  await expect(page.getByText('0 correct')).toBeVisible();
  await page.getByRole('button', { name: 'Leave quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Leave this quiz', exact: true }).click();
  await page.getByRole('button', { name: 'My activity' }).click();
  await expect(page.getByText('Your first encore is waiting.')).toBeVisible();
});

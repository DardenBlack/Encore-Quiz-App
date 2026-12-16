import { test, expect } from '@playwright/test';
import { completeGameQuiz } from '../game-quiz-flow.js';

test.beforeEach(async ({ page }) => {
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

test('game OST selections complete, replay, and persist through the real local API', async ({ page }) => completeGameQuiz({ page }));

for (const selection of ['one', 'all']) {
  test(`game OST starts with ${selection} games through the real local API`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Find your frequency/ }).click();
    await page.getByRole('button', { name: /Video game OST/ }).click();
    if (selection === 'one') {
      await page.getByRole('button', { name: 'Clear selection' }).click();
      await page.getByRole('checkbox', { name: 'GTA VI', exact: true }).check();
    }
    const responsePromise = page.waitForResponse(response => response.url().includes('/api/soundtracks?'));
    await page.getByRole('button', { name: 'Start the quiz' }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    expect(new URL(response.url()).searchParams.get('gameIds').split(',')).toHaveLength(selection === 'one' ? 1 : 10);
    await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
    if (selection === 'one') await expect(page.locator('.answer-artist')).toHaveText(Array(4).fill('GTA VI'));
  });
}

test('a wishlist mixes saved games and musical artists through both API routes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('encore-wishlist', JSON.stringify([
    { id: 'game:alan-wake-2', name: 'Alan Wake 2' }, { id: 1973668, name: 'Three Days Grace' },
  ])));
  await page.goto('/');
  await page.getByRole('button', { name: 'Play wishlist mix', exact: true }).click();
  const gameRequest = page.waitForResponse(response => response.url().includes('/api/soundtracks?'));
  const artistRequest = page.waitForResponse(response => response.url().includes('/api/tracks?'));
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  expect((await gameRequest).status()).toBe(200);
  expect((await artistRequest).status()).toBe(200);
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  const names = await page.locator('.answer-artist').allTextContents();
  expect(names.every(name => ['Alan Wake 2', 'Three Days Grace'].includes(name))).toBe(true);
});

for (const selection of ['one', 'few', 'all']) {
  test(`Modern rock starts with ${selection} artists through the real local API`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Find your frequency/ }).click();
    await page.getByRole('button', { name: /Modern rock/ }).click();
    await expect(page.locator('.genre-artist-list>li')).toHaveCount(31);
    if (selection !== 'all') {
      await page.getByRole('button', { name: 'Clear selection' }).click();
      await page.getByRole('checkbox', { name: 'Three Days Grace', exact: true }).check();
      if (selection === 'few') await page.getByRole('checkbox', { name: 'Foo Fighters', exact: true }).check();
    }
    const responsePromise = page.waitForResponse(response => response.url().includes('/api/tracks?'));
    await page.getByRole('button', { name: 'Start the quiz' }).click();
    const response = await responsePromise;
    expect(response.status(), JSON.stringify(await response.json())).toBe(200);
    await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
    await expect(page.locator('.answer')).toHaveCount(4);
    const query = new URL(response.url()).searchParams;
    if (selection === 'one') expect(query.get('artistId')).toBe('1973668');
    if (selection === 'few') expect(new Set(query.get('artistIds').split(','))).toEqual(new Set(['1973668', '6906197']));
    if (selection === 'all') expect(query.get('artistIds').split(',')).toHaveLength(10);
    if (selection !== 'all') {
      const options = await page.locator('.answer-artist').allTextContents();
      expect(options.every(name => name === 'Three Days Grace' || selection === 'few' && name === 'Foo Fighters')).toBe(true);
    }
  });
}

test('random and wishlist mixes start through the real local API', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('encore-wishlist', JSON.stringify([
    { id: 1973668, name: 'Three Days Grace', genre: 'Hard Rock' },
    { id: 6906197, name: 'Foo Fighters', genre: 'Rock' },
  ])));
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await page.getByRole('button', { name: 'Leave quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Leave this quiz', exact: true }).click();
  await page.getByRole('button', { name: 'Play wishlist mix', exact: true }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  const names = await page.locator('.answer-artist').allTextContents();
  expect(names.every(name => name === 'Three Days Grace' || name === 'Foo Fighters')).toBe(true);
});

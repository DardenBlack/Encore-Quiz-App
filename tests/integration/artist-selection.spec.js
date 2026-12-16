import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.Audio = class {
      constructor(src) { this.src = src; this.currentTime = 0; }
      play() { this.onplaying?.(); return Promise.resolve(); }
      pause() { this.onpause?.(); }
      removeAttribute() {}
      load() {}
    };
  });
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

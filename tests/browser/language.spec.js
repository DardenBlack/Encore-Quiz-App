import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/tracks?**', route => route.fulfill({ json: Array.from({ length: 16 }, (_, i) => ({ id: i, title: `Original Song ${i}`, artist: 'Original Artist', preview: `https://example.com/${i}.m4a`, artwork: '', url: 'https://music.apple.com/' })) }));
  await page.route('**/api/artists?**', route => route.fulfill({ json: [{ id: 101, name: 'Adele', genre: 'Pop' }] }));
  await page.addInitScript(() => {
    window.__players = [];
    window.Audio = class {
      constructor(src) { this.src = src; this.currentTime = 0; window.__players.push(this); }
      play() { this.onplaying?.(); return Promise.resolve(); }
      pause() { this.onpause?.(); }
      load() {}
      removeAttribute() {}
    };
  });
});

test('EN is default, UA translates the interface and persists on refresh, and EN can be restored', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ua');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByRole('heading', { name: 'Знаєш цю пісню. А зможеш назвати?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Як грати' })).toBeVisible();
  await page.getByRole('button', { name: 'Як грати' }).click();
  await expect(page.getByRole('heading', { name: 'Гарна музика. Прості правила.' })).toBeVisible();
  await page.getByRole('button', { name: 'Закрити вікно' }).click();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Мова' })).toHaveValue('ua');
  await expect(page).toHaveTitle('Encore — Трохи музики. Трохи змагання.');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.screenshot({ path: 'test-results/encore-ukrainian-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/encore-ukrainian-mobile.png', fullPage: true });
  await page.getByRole('combobox', { name: 'Мова' }).selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', { name: 'Let’s play' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('en');
});

test('switching language during a quiz preserves the current song, score, and original music metadata', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Let’s play' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  const title = await page.evaluate(() => `Original Song ${window.__players.at(-1).src.match(/\/(\d+)\.m4a/)[1]}`);
  await page.locator('.answer').filter({ has: page.getByText(title, { exact: true }) }).click();
  await expect(page.getByText('ROUND 2 OF 10')).toBeVisible();
  const players = await page.evaluate(() => window.__players.length);
  const titles = await page.locator('.answer-title').allTextContents();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ua');
  await expect(page.getByText('РАУНД 2 ІЗ 10')).toBeVisible();
  await expect(page.getByText('Правильних відповідей: 1')).toBeVisible();
  expect(await page.evaluate(() => window.__players.length)).toBe(players);
  expect(await page.locator('.answer-title').allTextContents()).toEqual(titles);
  await expect(page.locator('.answer-artist').first()).toHaveText('Original Artist');
  for (let round = 2; round <= 10; round++) {
    await expect(page.getByText(`РАУНД ${round} ІЗ 10`)).toBeVisible();
    await page.getByRole('button', { name: 'Пропустити пісню' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Твої відповіді' })).toBeVisible();
  await expect(page.locator('.result-score strong')).toHaveText('1/ 10');
  await page.getByRole('combobox', { name: 'Мова' }).selectOption('en');
  await expect(page.getByRole('heading', { name: 'Your track record' })).toBeVisible();
  await page.getByRole('button', { name: 'My activity' }).click();
  await expect(page.locator('.history-list')).toContainText('The random mix');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('encore-history'))[0].selection)).toBe('The random mix');
});

test('Ukrainian artist search translates errors and wishlist actions without changing catalog names', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ua');
  await page.getByRole('button', { name: /Улюблені виконавці, збережено: 0/ }).click();
  let fail = true;
  await page.route('**/api/artists?**', route => fail ? route.fulfill({ status: 502, json: { error: 'Artist search is unavailable right now. Please try again.' } }) : route.fulfill({ json: [{ id: 101, name: 'Adele', genre: 'Pop' }] }));
  await page.getByPlaceholder('Знайти виконавця…').fill('Adele');
  await expect(page.getByRole('alert')).toContainText('Пошук виконавців тимчасово недоступний.');
  fail = false;
  await page.getByRole('button', { name: 'Повторити пошук' }).click();
  await page.getByRole('button', { name: 'Зберегти Adele до улюблених' }).click();
  await expect(page.locator('.wishlist-message')).toHaveText('Adele додано до улюблених.');
  await expect(page.locator('.saved-artist strong')).toHaveText('Adele');
  await expect(page.locator('.saved-artist small')).toHaveText('Поп');
  await page.getByRole('button', { name: 'Видалити Adele з улюблених' }).last().click();
  await expect(page.locator('.wishlist-message')).toHaveText('Adele видалено з улюблених.');
});

import { expect } from '@playwright/test';
import { GAME_SOUNDTRACKS } from '../src/game-soundtracks.js';
import { soundtrackSongs } from './soundtrack-fixture.js';

export async function completeGameQuiz({ page }, path = '/') {
  await page.goto(path);
  await page.getByRole('button', { name: /Find your frequency/ }).click();
  await page.getByRole('button', { name: /Video game OST/ }).click();
  await expect(page.locator('.genre-artist-list>li')).toHaveCount(30);
  await expect(page.getByRole('checkbox', { name: 'Select all games' })).toBeChecked();
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await expect(page.getByRole('button', { name: 'Start the quiz' })).toBeDisabled();
  for (const game of ['Alan Wake 2', 'Cyberpunk 2077']) await page.getByRole('checkbox', { name: game, exact: true }).check();
  await page.getByRole('button', { name: 'Save Alan Wake 2 to wishlist' }).click();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  const games = [];
  for (let round = 0; round < 10; round++) {
    await expect(page.getByText(`ROUND ${round + 1} OF 10`)).toBeVisible();
    await expect(page.locator('.answer-cover')).toHaveCount(4);
    const src = await page.evaluate(() => window.__players.at(-1).src);
    const game = GAME_SOUNDTRACKS.find(game => soundtrackSongs(game.collectionIds[0]).some(track => track.previewUrl === src));
    const track = soundtrackSongs(game.collectionIds[0]).find(track => track.previewUrl === src);
    games.push(game.name);
    const optionGames = await page.locator('.answer-artist').allTextContents();
    expect(optionGames.every(name => ['Alan Wake 2', 'Cyberpunk 2077'].includes(name))).toBe(true);
    await page.locator('.answer').filter({ has: page.locator('.answer-artist', { hasText: game.name }) }).filter({ has: page.getByText(track.trackName, { exact: true }) }).click();
  }
  expect(games.filter(game => game === 'Alan Wake 2')).toHaveLength(5);
  await expect(page.locator('.result-score strong')).toHaveText('10/ 10');
  await expect(page.locator('.result-row')).toHaveCount(10);
  await expect(page.locator('.result-row').first()).toContainText('Music by Original Composer');
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByRole('checkbox', { name: 'Alan Wake 2', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Cyberpunk 2077', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'GTA VI', exact: true })).not.toBeChecked();
  await page.reload();
  await page.getByRole('button', { name: 'Artist wishlist, 1 saved' }).click();
  await expect(page.locator('.saved-artist')).toContainText('Alan Wake 2');
  await page.getByRole('button', { name: 'Play solo quiz for Alan Wake 2' }).click();
  await expect(page.getByRole('checkbox', { name: 'Alan Wake 2', exact: true })).toBeChecked();
  await expect(page.locator('.genre-artist-choice input:checked')).toHaveCount(1);
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await expect(page.getByText('ROUND 1 OF 10')).toBeVisible();
  await expect(page.locator('.answer-artist')).toHaveText(Array(4).fill('Alan Wake 2'));
}

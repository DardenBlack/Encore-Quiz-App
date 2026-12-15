import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/pages',
  timeout: 45000,
  use: {
    baseURL: 'http://localhost:4173',
    headless: true,
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  },
  webServer: {
    command: 'node tests/serve-pages.js',
    url: 'http://localhost:4173/music-quiz/',
    reuseExistingServer: false,
  },
});

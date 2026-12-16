import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/integration',
  timeout: 30000,
  use: {
    baseURL: 'http://localhost:5175',
    headless: true,
    ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
  },
  webServer: {
    command: 'node --import ./tests/mock-music-provider.js server.js',
    url: 'http://localhost:5175',
    env: { PORT: '5175', NODE_ENV: 'test' },
    reuseExistingServer: false,
  },
});

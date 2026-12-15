import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './tests/browser', timeout: 45000, use: { baseURL: 'http://localhost:5173', headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) }, webServer: { command: 'npm run dev', url: 'http://localhost:5173', reuseExistingServer: true } });

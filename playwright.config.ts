import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const chromePath =
  process.env.PLAYWRIGHT_CHROME_PATH ||
  (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.WIKI_BASE_URL || 'http://127.0.0.1:4173/jiuxiao-wiki',
    headless: true,
    launchOptions: chromePath ? { executablePath: chromePath } : undefined,
    trace: 'off',
    screenshot: 'off',
    actionTimeout: 10_000,
  },
});

import { defineConfig, devices } from '@playwright/test';
import { ana, storageStatePath } from './support/members';

const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3101';
const isCi = process.env.CI !== undefined;

export default defineConfig({
  testDir: 'tests',
  globalSetup: './support/global-setup.ts',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  reporter: isCi
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    storageState: storageStatePath(ana),
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium-pixel', use: { ...devices['Pixel 7'] } },
    { name: 'webkit-iphone', use: { ...devices['iPhone 15'] } },
  ],
});

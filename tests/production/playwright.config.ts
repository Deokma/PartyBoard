import {defineConfig, devices} from '@playwright/test';
import {resolve} from 'node:path';

const cwd=resolve(__dirname,'../..');
const preview='http://localhost:4173/PartyBoard/';

// Keep the local API build separate from artifacts intended for GitHub Pages.
export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 90_000,
  expect: {timeout: 15_000},
  reporter: 'list',
  outputDir: './test-results',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: preview,
    ...(process.env.PLAYWRIGHT_CHANNEL ? {channel: process.env.PLAYWRIGHT_CHANNEL} : {}),
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  },
  webServer: [
    {
      cwd, command:'pnpm --filter @partyboard/server dev',
      port:8787, timeout:120_000, reuseExistingServer:!process.env.CI,
    },
    {
      cwd,
      command:'pnpm --filter @partyboard/web exec vite build --outDir .smoke.local && '+
        'pnpm --filter @partyboard/web exec vite preview --outDir .smoke.local --host 127.0.0.1 --port 4173 --strictPort',
      env:{VITE_API_URL:'http://localhost:8787'},
      url:preview, timeout:180_000, reuseExistingServer:false,
    },
  ],
});

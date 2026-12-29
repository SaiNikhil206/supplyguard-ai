import { defineConfig } from '@playwright/test';

/**
 * Visual regression baseline (NFR-09). Builds the app in mock mode and compares screenshots in the installed
 * Microsoft Edge (no browser download). Pictures depend on the OS font rendering, so they are kept per platform.
 */
const PORT = 4180;

export default defineConfig({
  testDir: './visual',
  testMatch: '**/*.visual.ts',
  snapshotPathTemplate: '{testDir}/baseline/{platform}/{arg}{ext}',
  workers: 1,
  timeout: 600_000,
  reporter: 'list',
  expect: { timeout: 30_000, toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.001 } },
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: 'msedge',
    locale: 'en-GB',
    timezoneId: 'UTC',
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: {
    command: `npx vite build --outDir dist-visual && npx vite preview --outDir dist-visual --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    env: { VITE_API_MOCK: 'true' },
    reuseExistingServer: false,
    timeout: 600_000,
  },
});

import { defineConfig } from '@playwright/test';

// Browser tests open the built single-file app straight from disk (file://), exactly as a
// visitor who downloaded it would. Set POM_HTML to test another copy.
export default defineConfig({
  testDir: 'tests',
  testMatch: /.*\.spec\.ts$/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    browserName: 'chromium',
    reducedMotion: 'reduce',
    deviceScaleFactor: 1
  },
  expect: {
    toHaveScreenshot: { maxDiffPixels: 0, animations: 'disabled', caret: 'hide' }
  },
  // Screenshots differ between operating systems (fonts), so each platform keeps its own set.
  snapshotPathTemplate: '{testDir}/visual/__screenshots__/{platform}/{arg}{ext}'
});

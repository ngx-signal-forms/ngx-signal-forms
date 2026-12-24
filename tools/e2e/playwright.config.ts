import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env['CI']);

/** Specs for the shared e2e helpers. They need a browser but no web server. */
export default defineConfig({
  testDir: '.',
  outputDir: '../../dist/.playwright/tools/e2e/test-output',
  forbidOnly: isCI,
  reporter: 'list',
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel:
          process.env['PLAYWRIGHT_BROWSER_CHANNEL'] ??
          (!isCI && process.platform === 'darwin' ? 'chrome' : undefined),
      },
    },
  ],
});

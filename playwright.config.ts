import { defineConfig, devices } from '@playwright/test';

/** Tests the real web build (npm run build:web) in Chrome, the way a phone would use it. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { ...devices['Pixel 7'], channel: 'chrome', baseURL: 'http://localhost:4173', trace: 'retain-on-failure',
    permissions: ['camera', 'microphone'],
    // A pretend camera that looks at our test bill.
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=e2e/bill.mjpeg'] },
  },
  webServer: { command: 'npx serve dist -l 4173 -L', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
});

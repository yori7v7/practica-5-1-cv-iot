import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';

const chrome = process.env.CV_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

export default defineConfig({
  testDir: './tests',
  testMatch: '*.spec.js',
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  use: { baseURL: 'http://localhost:4173', browserName: 'chromium', headless: true,
    launchOptions: {
      executablePath: existsSync(chrome) ? chrome : undefined,
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: { command: 'node scripts/serve.mjs', url: 'http://localhost:4173/practica-5-1-cv-iot/',
    reuseExistingServer: false, timeout: 15000 },
});

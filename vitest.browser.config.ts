import process from 'node:process';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import web from './apps/web/vite.config.ts';

export default defineConfig({
  plugins: web.plugins,
  test: {
    include: ['apps/web/src/**/*.browser.test.tsx'],
    browser: {
      enabled: true,
      headless: true,
      viewport: { width: 1200, height: 800 },
      provider: playwright({ launchOptions: { channel: process.env.FOUNDRY_BROWSER_CHANNEL || undefined } }),
      instances: [{ browser: 'chromium' }],
    },
  },
});

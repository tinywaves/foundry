import tailwindcss from '@tailwindcss/vite';
import process from 'node:process';
import { defineConfig } from 'vite';
import { webProxy } from '../web-shell.ts';
import { developmentPort } from '../../packages/runtime/src/development.ts';

export default defineConfig({
  appType: 'custom',
  plugins: [tailwindcss()],
  // This browser-only bundle does not need the "use client" directives in its dependencies.
  build: { rolldownOptions: { checks: { moduleLevelDirective: false } } },
  // Let the browser warmup load optimized dependencies while Vite crawls static imports.
  optimizeDeps: { holdUntilCrawlEnd: false },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.FOUNDRY_WEB_PORT ?? 5173),
    strictPort: true,
    proxy: webProxy(`http://127.0.0.1:${process.env.FOUNDRY_PORT ?? developmentPort}`),
  },
  preview: { proxy: webProxy(`http://127.0.0.1:${process.env.FOUNDRY_PORT ?? '11111'}`) },
});

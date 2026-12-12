import stylex from '@stylexjs/unplugin';
import process from 'node:process';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [stylex.vite({
    runtimeInjection: false,
    // Vite injects the dev stylesheet before Astryx and appends it in production.
    useCSSLayers: { before: ['reset', 'astryx-base', 'astryx-theme'] },
  })],
  // The whole app runs in the browser. Astryx client directives need no server boundary.
  build: { rolldownOptions: { checks: { moduleLevelDirective: false } } },
  // Let the browser warmup load optimized dependencies while Vite crawls static imports.
  optimizeDeps: { holdUntilCrawlEnd: false },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.FOUNDRY_WEB_PORT ?? 5173),
    strictPort: true,
    proxy: {
      '/api': { target: `http://127.0.0.1:${process.env.FOUNDRY_PORT ?? 11_111}` },
    },
  },
});

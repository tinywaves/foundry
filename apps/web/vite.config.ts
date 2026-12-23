import stylex from '@stylexjs/unplugin';
import tailwindcss from '@tailwindcss/vite';
import process from 'node:process';
import { defineConfig } from 'vite';
import { developmentPort } from '../../packages/runtime/src/development.ts';

function apiProxy(defaultPort: string) {
  return { '/api': { target: `http://127.0.0.1:${process.env.FOUNDRY_PORT ?? defaultPort}` } };
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    stylex.vite({
      classNamePrefix: 'foundry-',
      runtimeInjection: false,
      // Vite injects the dev stylesheet before Astryx and appends it in production.
      useCSSLayers: { before: ['reset', 'astryx-base', 'astryx-theme'] },
    }),
  ],
  // The whole app runs in the browser. Astryx client directives need no server boundary.
  build: { rolldownOptions: { checks: { moduleLevelDirective: false } } },
  // Let the browser warmup load optimized dependencies while Vite crawls static imports.
  optimizeDeps: { holdUntilCrawlEnd: false },
  server: {
    host: '127.0.0.1',
    port: Number(process.env.FOUNDRY_WEB_PORT ?? 5173),
    strictPort: true,
    proxy: apiProxy(developmentPort),
  },
  preview: { proxy: apiProxy('11111') },
});

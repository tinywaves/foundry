import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { colorTheme } from '@foundry/contracts';
import type { Core } from '@foundry/core';
import { webPages } from '../../../web-shell';

export interface WebRoot {
  root: string;
  mode: 'development' | 'production';
}

export function webRoutes({ root, mode }: WebRoot, settings: Core['settings']) {
  const routes = new Hono();
  routes.on('GET', [...webPages, '/settings/*'], async (c) => {
    let html;
    try {
      html = await readFile(path.join(root, 'index.html'), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return c.notFound();
      }
      throw error;
    }
    if (mode === 'development') {
      html = html.replace(
        '<head>',
        '<head>\n    <script type="module" src="/@vite/client"></script>',
      );
    }
    const theme = settings.get(colorTheme).value;
    if (theme === 'dark' || theme === 'light') {
      html = html.replace(
        'name="color-scheme" content="light dark"',
        () => `name="color-scheme" content="${theme}"`,
      );
    }
    c.header('Cache-Control', 'no-store');
    return c.html(html);
  });
  if (mode === 'production') {
    routes.use('/*', serveStatic({ root }));
  }
  return routes;
}

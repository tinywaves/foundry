import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';

export function webRoutes(root: string) {
  const routes = new Hono();
  const index = serveStatic({ root, path: 'index.html' });
  routes.use('/*', serveStatic({ root }));
  routes.get('/library/sites', index);
  routes.get('/settings/*', index);
  routes.get('/settings', index);
  return routes;
}

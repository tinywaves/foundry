import { Hono } from 'hono';
import type { Core } from '@foundry/core';

export function serverRoutes(service: Core['server']) {
  const routes = new Hono();
  routes.get('/info', (c) => c.json(service.info()));
  routes.get('/logs', async (c) => c.json(await service.logs()));
  return routes;
}

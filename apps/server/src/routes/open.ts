import { Hono } from 'hono';
import { openRequest } from '@foundry/contracts';
import { ServiceError } from '@foundry/core';
import type { Core } from '@foundry/core';

export function openRoutes(open: Core['open']) {
  const routes = new Hono();
  routes.post('/', async (c) => {
    if (c.req.header('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
      return c.json({ error: { code: 'INVALID_JSON', message: 'Expected application/json' } }, 400);
    }
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: { code: 'INVALID_JSON', message: 'Expected a JSON body' } }, 400);
    }
    const parsed = openRequest.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: { code: 'INVALID_TARGET', message: 'Expected a known Foundry target' } }, 400);
    }
    try {
      return c.json(await open(parsed.data.target));
    } catch (error) {
      throw new ServiceError('OPEN_FAILED', 'Could not open the requested file or folder', 500, { cause: error });
    }
  });
  return routes;
}

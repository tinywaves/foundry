import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { diagnosticsBatch } from '@foundry/contracts';
import type { Logger } from '@foundry/logging/node';
import { readJson } from '../lib/json';

export function diagnosticsRoutes(logger: Logger) {
  const routes = new Hono();
  let windowStart = performance.now();
  let requests = 0;
  routes.post('/', (c, next) => {
    if (c.req.header('Origin') !== new URL(c.req.url).origin) {
      return c.body(null, 403);
    }
    if (performance.now() - windowStart >= 10_000) {
      windowStart = performance.now();
      requests = 0;
    }
    return ++requests > 60 ? c.body(null, 429) : next();
  }, bodyLimit({ maxSize: 4096, onError: (c) => c.body(null, 413) }), async (c) => {
    const parsed = diagnosticsBatch.safeParse(await readJson(c));
    if (!parsed.success) {
      return c.body(null, 400);
    }
    for (const { event, traceId, requestId, ...fields } of parsed.data) {
      logger.run({ traceId, requestId }, () => logger.log(event, fields));
    }
    return c.body(null, 204);
  });
  return routes;
}

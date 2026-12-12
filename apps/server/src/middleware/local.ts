import { defineMiddleware } from 'hono/handler';

export const localRequests = defineMiddleware(async (c, next) => {
  const url = new URL(c.req.url);
  const origin = c.req.header('Origin');
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || (origin && origin !== url.origin)) {
    return c.json({ error: { code: 'FORBIDDEN', message: 'Local requests only' } }, 403);
  }
  c.header('Cache-Control', 'no-store');
  await next();
});

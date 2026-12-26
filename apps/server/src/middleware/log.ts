import { randomUUID } from 'node:crypto';
import { defineMiddleware } from 'hono/handler';
import { matchedRoutes } from 'hono/route';
import { clientHeader, diagnosticsPath, eventsPath, requestHeader, traceHeader } from '@foundry/contracts';
import { ServiceError } from '@foundry/core';
import { elapsed, resolveTraceId } from '@foundry/logging';
import type { Logger } from '@foundry/logging/node';

export function logRequests(logger: Logger) {
  return defineMiddleware(async (c, next) => {
    const routes = matchedRoutes(c);
    const route = routes.find(({ path }) => !path.endsWith('*'))?.path
      ?? routes.find(({ path }) => path.startsWith('/api/') || path === '/settings/*')?.path;
    if (route === diagnosticsPath) {
      return next();
    }
    const traceId = resolveTraceId(route === eventsPath ? c.req.query('traceId') : c.req.header(traceHeader));
    const requestId = randomUUID();
    c.header(traceHeader, traceId);
    c.header(requestHeader, requestId);
    return logger.run({ traceId, requestId }, async () => {
      const started = performance.now();
      const request = { method: c.req.method, route, client: c.req.header(clientHeader) };
      if (route) {
        logger.log('request.started', request);
      }
      await next();
      const { status } = c.res;
      const { error } = c;
      const fields = { ...request, status, durationMs: elapsed(started) };
      if (status >= 500) {
        const code = error instanceof ServiceError ? error.code : 'INTERNAL_ERROR';
        logger.log('request.failed', { ...fields, code }, error instanceof ServiceError ? error.cause : error);
      } else if (c.req.raw.signal.aborted) {
        logger.log('request.cancelled', fields);
      } else if (status >= 400 && route?.startsWith('/api/')) {
        const code = error instanceof ServiceError ? error.code : (status === 403 ? 'FORBIDDEN' : 'NOT_FOUND');
        logger.log('request.rejected', { ...fields, code }, error instanceof ServiceError ? error.cause : error);
      } else if (route) {
        logger.log('request.completed', fields);
      }
    });
  });
}

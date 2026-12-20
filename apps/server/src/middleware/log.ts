import { defineMiddleware } from 'hono/handler';
import { matchedRoutes } from 'hono/route';
import type { Logger } from 'pino';
import { serverPath } from '@foundry/contracts';
import { errorCode, ServiceError } from '@foundry/core';

export function logRequests(logger: Logger) {
  return defineMiddleware(async (c, next) => {
    const started = performance.now();
    await next();
    const { status } = c.res;
    const { error } = c;
    const hasFailed = status >= 500 || (error instanceof ServiceError && error.cause !== undefined);
    if (!hasFailed && !logger.isLevelEnabled('debug')) {
      return;
    }
    const fields = {
      method: c.req.method,
      route: matchedRoutes(c).find(({ path }) => path.startsWith('/api/') && !path.endsWith('*'))?.path,
      status,
      durationMs: Math.round(performance.now() - started),
    };
    if (hasFailed) {
      const level = status >= 500 ? 'error' : 'warn';
      const cause = error instanceof ServiceError ? error.cause : error;
      logger[level]({
        ...fields,
        code: error instanceof ServiceError ? error.code : 'INTERNAL_ERROR',
        errorType: cause instanceof Error ? cause.name : undefined,
        errorCode: errorCode(cause),
      }, 'Request failed');
    } else if (fields.route && fields.route !== `${serverPath}/logs`) {
      logger.debug(fields, 'Request completed');
    }
  });
}

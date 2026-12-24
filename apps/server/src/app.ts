import { Hono } from 'hono';
import { eventsPath, providersPath, serverIdentity, settingsPath } from '@foundry/contracts';
import type { Core } from '@foundry/core';
import type { Logger } from 'pino';
import { ServiceError } from '@foundry/core';
import { providersRoutes } from './routes/providers';
import { localRequests } from './middleware/local';
import { logRequests } from './middleware/log';
import { eventStream } from './routes/events';
import { settingsRoutes } from './routes/settings';

export function createApp(core: Core, logger?: Logger) {
  const app = new Hono();
  if (logger) {
    app.use('*', logRequests(logger));
  }
  app.use('*', async (c, next) => {
    c.header('Server', serverIdentity);
    await next();
  });
  app.use('/api/*', localRequests);
  app.onError((error, c) => error instanceof ServiceError
    ? c.json({ error: { code: error.code, message: error.message } }, error.status)
    : c.json({ error: { code: 'INTERNAL_ERROR', message: 'Request failed' } }, 500));
  app.get(eventsPath, (c) => eventStream(c, core));
  app.route(providersPath, providersRoutes(core.providers));
  app.route(settingsPath, settingsRoutes(core.settings));
  app.all('/api/*', (c) => c.json(
    {
      error: {
        code: 'NOT_FOUND',
        message: 'Unknown API endpoint',
      },
    },
    404,
  ));
  return app;
}

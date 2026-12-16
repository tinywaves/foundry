import { Hono } from 'hono';
import { eventsPath, filePickerPath, openPath, pingPath, providersPath, serverPath, settingsPath } from '@foundry/contracts';
import type { Core } from '@foundry/core';
import type { Logger } from 'pino';
import { ServiceError } from '@foundry/core';
import { filePickerRoutes } from './routes/file-picker';
import { providersRoutes } from './routes/providers';
import { localRequests } from './middleware/local';
import { eventStream } from './routes/events';
import { openRoutes } from './routes/open';
import { serverRoutes } from './routes/server';
import { settingsRoutes } from './routes/settings';

export function createApp(core: Core, logger?: Logger) {
  const app = new Hono();
  app.use('/api/*', localRequests);
  app.onError((error, c) => {
    if (error instanceof ServiceError) {
      return c.json({ error: { code: error.code, message: error.message } }, error.status);
    }
    logger?.error({ name: error.name, method: c.req.method }, 'Request failed');
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'Request failed' } }, 500);
  });
  app.get(pingPath, (c) => c.json(core.ping()));
  app.get(eventsPath, (c) => eventStream(c, core));
  app.route(filePickerPath, filePickerRoutes(core.pick));
  app.route(providersPath, providersRoutes(core.providers));
  app.route(openPath, openRoutes(core.open));
  app.route(serverPath, serverRoutes(core.server));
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

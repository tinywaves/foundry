import process from 'node:process';
import path from 'node:path';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { getPaths, serverURL } from '@foundry/runtime';
import { createCore, errorCode } from '@foundry/core';
import { createLogger } from './logger';
import { createApp } from './app';
import { webRoutes } from './routes/web';
import type { WebRoot } from './routes/web';

export async function listen(migrations: string, web: WebRoot) {
  const url = serverURL();
  const paths = getPaths();
  const logger = createLogger(paths.logs);
  const port = Number(new URL(url).port || 80);
  const marker = path.join(paths.runtime, `server-${port}.json`);
  mkdirSync(paths.runtime, { recursive: true, mode: 0o700 });
  let core;
  try {
    core = await createCore({ ...paths, migrations, logger });
  } catch (error) {
    logger.fatal({
      errorCode: errorCode(error) ?? 'UNKNOWN_ERROR',
      errorType: error instanceof Error ? error.name : undefined,
    }, 'Database initialization failed');
    throw error;
  }
  const app = createApp(core, logger);
  core.subscribe(
    (event) => logger.info(
      event,
      event.type === 'settings.changed' ? 'Setting changed' : 'Provider changed',
    ),
  );
  app.route('/', webRoutes(web, core.settings));
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port }, () => {
    const info = { url, pid: process.pid, startedAt: Date.now() };
    writeFileSync(marker, JSON.stringify(info), { mode: 0o600 });
    server.once('close', () => {
      core.close();
      logger.info({ url }, 'Server stopped');
      rmSync(marker, { force: true });
    });
    logger.info({ url }, 'Server ready');
    if (process.send) {
      process.send('ready');
    } else {
      console.info(`Foundry API: ${url}`);
    }
  });
  server.on('error', (error) => {
    logger.fatal(
      {
        errorType: error.name,
        errorCode: errorCode(error) ?? 'UNKNOWN_ERROR',
      },
      'Server failed',
    );
    core.close();
    if (!process.send) {
      throw error;
    }
    process.exitCode = 1;
    process.send(
      { error: error.message, code: (error as NodeJS.ErrnoException).code },
      () => process.disconnect?.(),
    );
  });
  function stop() {
    if (!server.listening) {
      return;
    }

    server.close();
    if ('closeAllConnections' in server) {
      server.closeAllConnections();
    }
  }
  process.once('disconnect', stop);
  // The listener keeps IPC referenced, which otherwise blocks Node watch restarts.
  process.channel?.unref();
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

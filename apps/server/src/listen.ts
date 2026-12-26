import process from 'node:process';
import path from 'node:path';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { getPaths, serverURL } from '@foundry/runtime';
import { createCore } from '@foundry/core';
import { createLogger } from '@foundry/logging/node';
import { elapsed } from '@foundry/logging';
import { createApp } from './app';
import { webRoutes } from './routes/web';
import type { WebRoot } from './routes/web';

export async function listen(migrations: string, web: WebRoot) {
  const paths = getPaths();
  const logger = createLogger(paths.logs, 'server', process.env.FOUNDRY_STARTUP_TRACE_ID);
  const started = performance.now();
  let url;
  try {
    url = serverURL();
    mkdirSync(paths.runtime, { recursive: true, mode: 0o700 });
  } catch (error) {
    logger.log('server.failed', {}, error);
    throw error;
  }
  const port = Number(new URL(url).port || 80);
  const marker = path.join(paths.runtime, `server-${port}.json`);
  logger.log('server.starting', { port });
  const core = await createCore({ ...paths, migrations, log: logger.log });
  const app = createApp(core, logger);
  app.route('/', webRoutes(web, core.settings));
  const server = serve({ fetch: app.fetch, hostname: '127.0.0.1', port }, () => {
    const info = { url, pid: process.pid, startedAt: Date.now() };
    try {
      writeFileSync(marker, JSON.stringify(info), { mode: 0o600 });
    } catch (error) {
      logger.log('server.failed', { port }, error);
      throw error;
    }
    server.once('close', () => {
      core.close();
      logger.log('server.stopped', { port, durationMs: elapsed(started) });
      rmSync(marker, { force: true });
    });
    logger.log('server.ready', { port, durationMs: elapsed(started) });
    if (process.send) {
      process.send('ready');
    } else {
      console.info(`Foundry API: ${url}`);
    }
  });
  server.on('error', (error) => {
    logger.log('server.failed', { port, durationMs: elapsed(started) }, error);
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

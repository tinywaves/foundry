import process from 'node:process';
import { ApiError, createClient } from '@foundry/client';
import { elapsed } from '@foundry/logging';
import { createLogger } from '@foundry/logging/node';
import type { Logger } from '@foundry/logging/node';
import { ensureServer, getPaths, serverURL } from '@foundry/runtime';

export async function runOperation<T>(action: (logger: Logger) => Promise<T>) {
  const logger = createLogger(getPaths().logs, 'cli');
  const command = process.argv[2] === 'web' ? 'web' : process.argv.slice(2, 4).join(' ');
  const started = performance.now();
  logger.log('cli.started', { command });
  try {
    const result = await action(logger);
    logger.log('cli.completed', { command, durationMs: elapsed(started) });
    return result;
  } catch (error) {
    const code = error instanceof ApiError ? error.code : undefined;
    logger.log('cli.failed', { command, durationMs: elapsed(started), code }, code ? undefined : error);
    throw error;
  }
}

export function runWithClient<T>(
  port: string | undefined,
  devEntry: URL | undefined,
  action: (client: ReturnType<typeof createClient>) => Promise<T>,
) {
  return runOperation(async (logger) => {
    const url = serverURL(port);
    const child = await ensureServer(url, { devEntry, logger });
    try {
      return await action(createClient(url, { client: 'cli', traceId: logger.current().traceId }));
    } finally {
      if (child?.connected) {
        child.disconnect();
      }
    }
  });
}

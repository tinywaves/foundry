import process from 'node:process';
import { fork } from 'node:child_process';
import { elapsed } from '@foundry/logging';
import type { Logger } from '@foundry/logging/node';
import { assertCompatibleServer } from '@foundry/client';

export function serverURL(value = process.env.FOUNDRY_PORT ?? '11111') {
  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
    throw Object.assign(new Error('Invalid Foundry port'), { code: 'INVALID_PORT' });
  }
  return `http://127.0.0.1:${port}`;
}

interface LaunchOptions {
  devEntry?: URL;
  shouldWatch?: boolean;
  logger?: Logger;
}

export async function ensureServer(url: string, options: LaunchOptions = {}) {
  const { logger } = options;
  const started = performance.now();
  const port = Number(new URL(url).port || 80);
  logger?.log('runtime.probing', { port });
  try {
    const child = await startServer(url, options);
    logger?.log(child ? 'runtime.ready' : 'runtime.reused', { port, durationMs: elapsed(started) });
    return child;
  } catch (error) {
    const status = error instanceof Error && 'status' in error && typeof error.status === 'number' ? error.status : undefined;
    logger?.log('runtime.failed', { port, durationMs: elapsed(started), status }, error);
    throw error;
  }
}

async function startServer(url: string, { devEntry, shouldWatch, logger }: LaunchOptions) {
  const traceId = logger?.current().traceId;
  try {
    await assertCompatibleServer(url, traceId);
    return;
  } catch (error) {
    if (!(error instanceof Error && (error.cause as NodeJS.ErrnoException | undefined)?.code === 'ECONNREFUSED')) {
      throw error;
    }
  }

  logger?.log('runtime.starting', { port: Number(new URL(url).port || 80) });
  const entry = devEntry ?? new URL('../../server/dist/index.mjs', import.meta.url);
  const child = fork(entry, [], {
    execArgv: devEntry ? [...(shouldWatch ? ['--watch'] : []), '--import', 'tsx'] : [],
    env: {
      ...process.env,
      FOUNDRY_PORT: new URL(url).port || '80',
      FOUNDRY_STARTUP_TRACE_ID: traceId,
      ELECTRON_RUN_AS_NODE: '1',
    },
  });
  const stop = () => {
    child.kill();
  };
  process.once('exit', stop);
  child.once('exit', (code) => {
    process.off('exit', stop);
    logger?.log('runtime.exited', { exitCode: code ?? undefined });
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const deadline = AbortSignal.timeout(15_000);
      deadline.addEventListener(
        'abort',
        () => reject(Object.assign(new Error(`Timed out starting Foundry at ${url}`), { code: 'STARTUP_TIMEOUT' })),
        { once: true },
      );
      child.once('error', reject);
      child.once('exit', (code) => reject(Object.assign(new Error(`Foundry server exited (${code})`), { code: 'CHILD_EXIT' })));
      child.on('message', (message) => {
        if (message === 'ready') {
          resolve();
        } else if (typeof message === 'object' && 'error' in message) {
          if ('code' in message && message.code === 'EADDRINUSE') {
            resolve();
          } else {
            reject(new Error(String(message.error)));
          }
        }
      });
    });
    await assertCompatibleServer(url, traceId);
    return child;
  } catch (error) {
    child.kill();
    throw error;
  }
}

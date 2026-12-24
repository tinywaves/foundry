import process from 'node:process';
import { fork } from 'node:child_process';
import { assertCompatibleServer } from '@foundry/client';

export function serverURL(value = process.env.FOUNDRY_PORT ?? '11111') {
  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
    throw new Error('Invalid Foundry port');
  }
  return `http://127.0.0.1:${port}`;
}

export async function ensureServer(url: string, devEntry?: URL, shouldWatch = false) {
  try {
    await assertCompatibleServer(url);
    return;
  } catch (error) {
    if (!(error instanceof Error && (error.cause as NodeJS.ErrnoException | undefined)?.code === 'ECONNREFUSED')) {
      throw error;
    }
  }

  const entry = devEntry ?? new URL('../../server/dist/index.mjs', import.meta.url);
  const child = fork(entry, [], {
    execArgv: devEntry ? [...(shouldWatch ? ['--watch'] : []), '--import', 'tsx'] : [],
    env: { ...process.env, FOUNDRY_PORT: new URL(url).port || '80', ELECTRON_RUN_AS_NODE: '1' },
  });
  const stop = () => {
    child.kill();
  };
  process.once('exit', stop);
  child.once('exit', () => process.off('exit', stop));
  try {
    await new Promise<void>((resolve, reject) => {
      const deadline = AbortSignal.timeout(15_000);
      deadline.addEventListener(
        'abort',
        () => reject(new Error(`Timed out starting Foundry at ${url}`)),
        { once: true },
      );
      child.once('error', reject);
      child.once('exit', (code) => reject(new Error(`Foundry server exited (${code})`)));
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
    await assertCompatibleServer(url);
    return child;
  } catch (error) {
    child.kill();
    throw error;
  }
}

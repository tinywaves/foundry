import { Buffer } from 'node:buffer';
import { constants } from 'node:fs';
import { mkdir, open, readdir } from 'node:fs/promises';
import path from 'node:path';
import { serverLogErrorCode } from '@foundry/contracts';

const tailBytes = 64 * 1024;

export function serverLogFile(logs: string, time: number | string = Date.now()) {
  return path.join(logs, `server-${new Date(time).toISOString().slice(0, 10)}.log`);
}

export async function currentLogFile(logs: string) {
  const file = serverLogFile(logs);
  await mkdir(logs, { recursive: true, mode: 0o700 });
  try {
    const handle = await open(file, 'ax', 0o600);
    await handle.close();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
      throw error;
    }
  }
  return file;
}

async function logFiles(logs: string) {
  try {
    const files = await readdir(logs, { withFileTypes: true });
    const names = files.filter((file) => file.isFile()).map((file) => file.name);
    const daily = names.filter((name) => (/^server-\d{4}-\d{2}-\d{2}\.log$/).test(name))
      .toSorted((a, b) => b.localeCompare(a));
    if (names.includes('server.log')) {
      daily.push('server.log');
    }
    return daily.map((name) => path.join(logs, name));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

export async function* readLogTail(logs: string) {
  let remaining = tailBytes;
  const files = await logFiles(logs);
  for (const file of files) {
    let handle;
    try {
      handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      const { size } = await handle.stat();
      const start = Math.max(0, size - remaining);
      const buffer = Buffer.alloc(size - start);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, start);
      remaining -= bytesRead;
      const lines = buffer.toString('utf8', 0, bytesRead).split('\n');
      // A partial record must never be joined to a record from another day.
      yield* lines.slice(start > 0 ? 1 : 0, -1).toReversed();
      if (!remaining) {
        return;
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    } finally {
      await handle?.close();
    }
  }
}

// Fetch and native APIs wrap system errors. Never serialize their messages or arguments.
export function errorCode(cause: unknown) {
  let error = cause;
  const seen = new Set();
  while (error && typeof error === 'object' && !seen.has(error)) {
    seen.add(error);
    if (error instanceof Error && error.name === 'TimeoutError') {
      return 'TIMEOUT';
    }
    const code = serverLogErrorCode.safeParse('code' in error ? error.code : undefined);
    if (code.success) {
      return code.data;
    }
    error = 'cause' in error ? error.cause : undefined;
  }
}

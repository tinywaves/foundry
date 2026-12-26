import { AsyncLocalStorage } from 'node:async_hooks';
import { closeSync, constants, mkdirSync, openSync, writeSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pino } from 'pino';
import { z } from 'zod';
import { version } from '../../../package.json';
import { errorCode, levels, safeFields, resolveTraceId } from './index';
import type { Log } from './index';

const append = constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
const logLevel = z.enum(['debug', 'info', 'warn', 'error', 'fatal']);

export function logFile(logs: string, time: number | string = Date.now()) {
  return path.join(logs, `foundry-${new Date(time).toISOString().slice(0, 10)}.log`);
}

function writeLog(logs: string, line: string) {
  // Use the timestamp in the record even when the clock crosses midnight.
  const { time } = JSON.parse(line);
  const file = logFile(logs, time);
  let fd;
  try {
    fd = openSync(file, append, 0o600);
  } catch (error) {
    if (errorCode(error) !== 'ENOENT') {
      throw error;
    }
    mkdirSync(logs, { recursive: true, mode: 0o700 });
    fd = openSync(file, append, 0o600);
  }
  try {
    // Each process appends a complete, bounded JSON record in a single write.
    writeSync(fd, line);
  } finally {
    closeSync(fd);
  }
}

interface Context {
  traceId: string;
  requestId?: string;
}

export function createLogger(logs: string, source: 'server' | 'cli' | 'desktop', initialTraceId?: string) {
  const context = new AsyncLocalStorage<Context>();
  const root: Context = { traceId: resolveTraceId(initialTraceId) };
  const level = logLevel.safeParse(process.env.FOUNDRY_LOG_LEVEL).data ?? 'info';
  const writer = pino({
    base: { service: 'foundry', version, pid: process.pid },
    timestamp: pino.stdTimeFunctions.isoTime,
    level,
    formatters: { level: (name) => ({ level: name }) },
  }, {
    write(line) {
      try {
        writeLog(logs, line);
      } catch (error) {
        // A log failure must never turn a committed operation into an API failure.
        process.stderr.write(`Foundry log write failed (${errorCode(error) ?? 'UNKNOWN_ERROR'})\n${line}`);
      }
    },
  });
  const current = () => context.getStore() ?? root;
  const log: Log = (event, fields, error) => {
    if (!Object.hasOwn(levels, event) || !writer.isLevelEnabled(levels[event])) {
      return;
    }
    const details = error === undefined
      ? fields
      : {
          errorType: error instanceof Error ? error.name : 'Error',
          errorCode: errorCode(error) ?? 'UNKNOWN_ERROR',
          ...fields,
        };
    writer[levels[event]]({
      source: event.startsWith('web.') ? 'web' : source,
      event,
      ...current(),
      ...safeFields(details ?? {}),
    });
  };
  return {
    log,
    logs,
    level,
    current,
    run<T>({ traceId, requestId }: Context, action: () => T) {
      return context.run({
        traceId: resolveTraceId(traceId),
        requestId: requestId && resolveTraceId(requestId),
      }, action);
    },
  };
}
export type Logger = ReturnType<typeof createLogger>;

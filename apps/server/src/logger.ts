import { closeSync, constants, mkdirSync, openSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { serverEvent, serverLogFields, serverLogLevel } from '@foundry/contracts';
import { errorCode, serverLogFile } from '@foundry/core';
import { pino } from 'pino';

const append = constants.O_CREAT | constants.O_APPEND | constants.O_WRONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;

function writeLog(logs: string, line: string) {
  // Use the record timestamp for both the filename and the content across UTC midnight.
  const { time } = JSON.parse(line);
  const fd = openSync(serverLogFile(logs, time), append, 0o600);
  try {
    writeFileSync(fd, line);
  } finally {
    closeSync(fd);
  }
}

export function createLogger(logs: string) {
  mkdirSync(logs, { recursive: true, mode: 0o700 });
  return pino({
    base: { service: 'foundry' },
    timestamp: pino.stdTimeFunctions.isoTime,
    level: serverLogLevel.safeParse(process.env.FOUNDRY_LOG_LEVEL).data ?? 'info',
    formatters: {
      level: (level) => ({ level }),
      log(fields) {
        if (fields.type) {
          return serverEvent.safeParse(fields).data ?? {};
        }
        if (typeof fields.url === 'string' && (/^http:\/\/127\.0\.0\.1:\d+$/).test(fields.url)) {
          return { url: fields.url, pid: process.pid };
        }
        return serverLogFields.safeParse(fields).data ?? {};
      },
    },
  }, {
    write(line) {
      try {
        writeLog(logs, line);
      } catch (error) {
        // A logging failure must not turn a committed operation into an API failure.
        process.stderr.write(`Server log write failed (${errorCode(error) ?? 'UNKNOWN_ERROR'})\n${line}`);
      }
    },
  });
}

import path from 'node:path';
import { serverLogErrorCode } from '@foundry/contracts';

export function serverLogFile(logs: string, time: number | string = Date.now()) {
  return path.join(logs, `server-${new Date(time).toISOString().slice(0, 10)}.log`);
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

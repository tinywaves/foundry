import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pino } from 'pino';

export function createLogger(directory: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  return pino(
    { base: { service: 'foundry' } },
    pino.destination({ dest: path.join(directory, 'server.log'), sync: true }),
  );
}

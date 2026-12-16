import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pino } from 'pino';

export function createLogger(file: string) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  return pino(
    { base: { service: 'foundry' } },
    pino.destination({ dest: file, sync: true }),
  );
}

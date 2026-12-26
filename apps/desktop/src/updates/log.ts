import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { getPaths } from '@foundry/runtime';

export function updateLog() {
  return path.join(getPaths().logs, `updater-${new Date().toISOString().slice(0, 10)}.log`);
}

export function logUpdate(event: string, error?: unknown) {
  try {
    const log = updateLog();
    mkdirSync(path.dirname(log), { recursive: true });
    const reason = error instanceof Error ? error.message : undefined;
    appendFileSync(log, `${JSON.stringify({ time: new Date(), event, reason })}\n`, { mode: 0o600 });
  } catch (error_) {
    console.error('Could not write update log', error_);
  }
}

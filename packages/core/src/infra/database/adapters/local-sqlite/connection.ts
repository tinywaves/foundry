import { mkdirSync } from 'node:fs';
import path from 'node:path';
import SQLite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { elapsed } from '@foundry/logging';
import type { DatabaseOptions } from '../../connection';
import { migrateDatabase } from './migrate';

function connect(file: string) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  return drizzle(new SQLite(file));
}
export type LocalDatabase = ReturnType<typeof connect>;

export async function openDatabase(options: DatabaseOptions) {
  const started = performance.now();
  const { log } = options;
  log?.('database.opening');
  let db;
  try {
    db = connect(options.database);
    await migrateDatabase(db, options.migrations, options.backups, log);
    db.$client.pragma('journal_mode = WAL');
    log?.('database.ready', { durationMs: elapsed(started) });
    return db;
  } catch (error) {
    log?.('database.failed', { durationMs: elapsed(started) }, error);
    db?.$client.close();
    throw error;
  }
}

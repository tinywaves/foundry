import { mkdirSync } from 'node:fs';
import path from 'node:path';
import SQLite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import type { Log } from '@foundry/logging';
import { elapsed } from '@foundry/logging';
import { migrateDatabase } from './migrate';

export interface DatabaseOptions {
  database: string;
  backups: string;
  migrations: string;
  log?: Log;
}

function connect(file: string) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  return drizzle(new SQLite(file));
}
export type Database = ReturnType<typeof connect>;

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

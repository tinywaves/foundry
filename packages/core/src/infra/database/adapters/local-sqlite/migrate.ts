import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { Log } from '@foundry/logging';
import { elapsed } from '@foundry/logging';
import type { LocalDatabase } from './connection';

export function inspectMigrations(sqlite: LocalDatabase['$client'], migrationsFolder: string) {
  const migrations = readMigrationFiles({ migrationsFolder });
  const initialized = sqlite
    .prepare('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=\'__drizzle_migrations\'')
    .get();
  if (initialized) {
    const applied = sqlite
      .prepare('SELECT hash, created_at FROM __drizzle_migrations ORDER BY created_at')
      .all() as Array<{ hash: string; created_at: number }>;
    for (const [i, record] of applied.entries()) {
      if (record.hash !== migrations[i]?.hash || record.created_at !== migrations[i].folderMillis) {
        throw Object.assign(new Error('Unsupported database migration history. Check your Foundry version.'), {
          code: 'UNSUPPORTED_MIGRATION_HISTORY',
        });
      }
    }
    return { applied: applied.length, pending: migrations.length - applied.length };
  }
  if (
    sqlite
      .prepare('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name NOT LIKE \'sqlite_%\'')
      .get()
  ) {
    throw Object.assign(new Error('Refusing to migrate an unrecognized database'), { code: 'UNRECOGNIZED_DATABASE' });
  }
  return { applied: undefined, pending: migrations.length };
}

export async function migrateDatabase(db: LocalDatabase, migrationsFolder: string, backups: string, log?: Log) {
  const sqlite = db.$client;
  const { applied, pending: count } = inspectMigrations(sqlite, migrationsFolder);
  if (applied !== undefined) {
    if (count === 0) {
      log?.('database.current', { count: applied });
      return;
    }
    const started = performance.now();
    log?.('database.backup.started');
    mkdirSync(backups, { recursive: true, mode: 0o700 });
    await sqlite.backup(path.join(backups, `foundry-${Date.now()}.db`));
    log?.('database.backup.completed', { durationMs: elapsed(started) });
  }
  const started = performance.now();
  log?.('database.migration.started', { count });
  migrate(db, { migrationsFolder });
  log?.('database.migration.completed', { count, durationMs: elapsed(started) });
}

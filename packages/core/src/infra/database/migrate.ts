import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { Database } from './connection';

export async function migrateDatabase(db: Database, migrationsFolder: string, backups: string) {
  const config = { migrationsFolder };
  const migrations = readMigrationFiles(config);
  const sqlite = db.$client;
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
    if (applied.length === migrations.length) {
      return;
    }
    mkdirSync(backups, { recursive: true, mode: 0o700 });
    await sqlite.backup(path.join(backups, `foundry-${Date.now()}.db`));
  } else if (
    sqlite
      .prepare('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name NOT LIKE \'sqlite_%\'')
      .get()
  ) {
    throw Object.assign(new Error('Refusing to migrate an unrecognized database'), { code: 'UNRECOGNIZED_DATABASE' });
  }
  migrate(db, config);
}

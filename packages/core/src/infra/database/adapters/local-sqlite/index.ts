import SQLite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { ServiceError } from '../../../service-error';
import type { DatabaseOptions } from '../../connection';
import { providers } from '../../schema/providers';
import { settings } from '../../schema/settings';
import { openDatabase } from './connection';
import { inspectMigrations } from './migrate';

const schemaErrors = new Set(['UNSUPPORTED_MIGRATION_HISTORY', 'UNRECOGNIZED_DATABASE', 'SQLITE_NOTADB', 'SQLITE_CORRUPT', 'SQLITE_ERROR']);

function openReadOnly(options: DatabaseOptions) {
  let sqlite;
  try {
    sqlite = new SQLite(options.database, { readonly: true });
    const db = drizzle(sqlite);
    const { pending } = inspectMigrations(sqlite, options.migrations);
    if (!pending) {
      db.select().from(settings).prepare();
      db.select().from(providers).prepare();
    }
    return db;
  } catch (error) {
    sqlite?.close();
    const code = error instanceof Error && 'code' in error ? error.code : undefined;
    if (typeof code === 'string' && schemaErrors.has(code)) {
      throw new ServiceError('SOURCE_SCHEMA', 'Check the Local SQLite database format and Foundry version', 409, { cause: error });
    }
    throw new ServiceError('SOURCE_UNAVAILABLE', 'Cannot read the Local SQLite database', 503, { cause: error });
  }
}

export const localSqlite = {
  async connect(options: DatabaseOptions, mode: 'test' | 'open' | 'add') {
    const db = mode === 'test' ? openReadOnly(options) : await openDatabase(options);
    return { db, close: () => db.$client.close() };
  },
};

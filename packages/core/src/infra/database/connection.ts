import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type { SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy';
import type { Log } from '@foundry/logging';
import type { LocalDatabase } from './adapters/local-sqlite/connection';

export interface DatabaseOptions {
  database: string;
  config?: string;
  backups: string;
  migrations: string;
  log?: Log;
}

export type { LocalDatabase } from './adapters/local-sqlite/connection';
export type QueryDatabase = BaseSQLiteDatabase<'sync' | 'async', unknown>;
export type Database = LocalDatabase | SqliteRemoteDatabase;

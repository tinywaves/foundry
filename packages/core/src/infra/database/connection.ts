import { mkdirSync } from 'node:fs';
import path from 'node:path';
import SQLite from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrateDatabase } from './migrate';

export interface DatabaseOptions {
  database: string;
  backups: string;
  migrations: string;
}

function connect(file: string) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  return drizzle(new SQLite(file));
}
export type Database = ReturnType<typeof connect>;

export async function openDatabase(options: DatabaseOptions) {
  const db = connect(options.database);
  try {
    await migrateDatabase(db, options.migrations, options.backups);
    db.$client.pragma('journal_mode = WAL');
    return db;
  } catch (error) {
    db.$client.close();
    throw error;
  }
}

import { readMigrationFiles } from 'drizzle-orm/migrator';
import { ServiceError } from '../../../service-error';
import type { D1Transport, Statement } from './transport';

function incompatible(): never {
  throw new ServiceError('SOURCE_SCHEMA', 'Use a dedicated database with a compatible Foundry schema', 409);
}

async function testD1(http: D1Transport, migrations: ReturnType<typeof readMigrationFiles>) {
  const tables = await http.query('SELECT name FROM sqlite_schema WHERE type = \'table\'');
  const names = new Set(tables.map(([name]) => String(name)).filter((name) => !name.startsWith('sqlite_') && !name.startsWith('_cf_')));
  if (names.size === 0) {
    return 0;
  }
  // A password-protected beta database cannot be read as plaintext.
  if (!names.has('__drizzle_migrations') || names.has('__foundry_d1')) {
    incompatible();
  }
  const history = await http.query('SELECT hash, created_at FROM __drizzle_migrations ORDER BY created_at');
  if (history.length === 0 || history.some(([hash, at], i) =>
    hash !== migrations[i]?.hash || Number(at) !== migrations[i]?.folderMillis)) {
    incompatible();
  }
  if (history.length === migrations.length && (!names.has('settings') || !names.has('providers'))) {
    incompatible();
  }
  return history.length;
}

export async function prepareD1(http: D1Transport, folder: string, mode: 'test' | 'add' | 'open') {
  const migrations = readMigrationFiles({ migrationsFolder: folder });
  const applied = await testD1(http, migrations);
  if (mode === 'test') {
    return;
  }
  const statements: Statement[] = [];
  if (applied === 0) {
    if (mode === 'open') {
      incompatible();
    }
    statements.push({ sql: 'CREATE TABLE __drizzle_migrations (id INTEGER PRIMARY KEY, hash TEXT NOT NULL, created_at INTEGER NOT NULL UNIQUE)' });
  }
  for (const migration of migrations.slice(applied)) {
    statements.push(...migration.sql.filter((sql) => sql.trim()).map((sql) => ({ sql })), {
      sql: 'INSERT INTO __drizzle_migrations (hash,created_at) VALUES (?, ?)',
      params: [migration.hash, migration.folderMillis],
    });
  }
  if (statements.length > 0) {
    await http.batch(statements);
  }
  await http.batch([
    { sql: 'SELECT module, panel, card, row, value FROM settings LIMIT 0' },
    { sql: 'SELECT id, api_key, models FROM providers LIMIT 0' },
    { sql: 'UPDATE providers SET updated_at = updated_at WHERE 0' },
  ]);
}

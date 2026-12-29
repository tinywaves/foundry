import { cloudflareD1 } from './adapters/cloudflare-d1-sqlite-database';
import { localSqlite } from './adapters/local-sqlite';
import type { Configuration } from './config';
import type { DatabaseOptions } from './connection';

export const adapters = {
  'local-sqlite': localSqlite,
  'cloudflare-d1': cloudflareD1,
};

export function connect(options: DatabaseOptions, entry: Configuration['sources'][string], mode: 'test' | 'open' | 'add') {
  return entry.from === 'local-sqlite' ? adapters[entry.from].connect(options, mode) : adapters[entry.from].connect(options.migrations, entry.config, mode);
}

export type Connection = Awaited<ReturnType<typeof connect>>;

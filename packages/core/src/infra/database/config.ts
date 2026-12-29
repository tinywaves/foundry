import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { d1Config, dataSourceId, sourceEdit } from '@foundry/contracts';
import type { SourceInput } from '@foundry/contracts';
import { ServiceError } from '../service-error';
import type { DatabaseOptions } from './connection';

type Entry = SourceInput | { name: string; from: 'local-sqlite'; config: Record<string, never> };
export interface Configuration {
  active: string;
  sources: Record<string, Entry>;
}
function initial(): Configuration {
  return { active: 'local', sources: { local: { name: 'Local SQLite', from: 'local-sqlite', config: {} } } };
}
function decode(raw: string): Configuration {
  const { active, sources } = JSON.parse(raw).dataSource;
  if (!Object.hasOwn(sources, 'local') || !Object.hasOwn(sources, active)) {
    throw new Error('Missing data source');
  }
  const entries: Configuration['sources'] = {};
  for (const [id, item] of Object.entries<Entry>(sources)) {
    dataSourceId.parse(id);
    const name = sourceEdit.shape.name.parse(item.name);
    if (id === 'local' && item.from === 'local-sqlite' && Object.keys(item.config).length === 0) {
      entries[id] = { from: item.from, name, config: {} };
    } else if (id !== 'local' && item.from === 'cloudflare-d1') {
      entries[id] = { from: item.from, name, config: d1Config.parse(item.config) };
    } else {
      throw new Error('Invalid data source');
    }
  }
  return { active: dataSourceId.parse(active), sources: entries };
}

export function configuration(options: DatabaseOptions) {
  const file = options.config ?? path.join(path.dirname(options.database), '..', 'config.json');
  let current = initial();
  let isInvalid = false;
  function save(dataSource: Configuration, shouldRepair = false) {
    try {
      mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
      if (shouldRepair) {
        copyFileSync(file, `${file}.${randomUUID()}.bak`);
      }
      const tmp = `${file}.${randomUUID()}.tmp`;
      writeFileSync(tmp, `${JSON.stringify({ dataSource }, null, 2)}\n`, { mode: 0o600, flag: 'wx', flush: true });
      renameSync(tmp, file);
      current = dataSource;
      isInvalid = false;
    } catch {
      throw new ServiceError('SOURCE_SAVE', 'Cannot save the data source configuration', 500);
    }
  }
  if (existsSync(file)) {
    try {
      current = decode(readFileSync(file, 'utf8'));
    } catch {
      isInvalid = true;
    }
  } else if (!existsSync(options.database)) {
    save(current);
  }
  return {
    get current() {
      return current;
    },
    get invalid() {
      return isInvalid;
    },
    save,
  };
}

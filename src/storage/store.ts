import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import type { FoundrySettings } from '@dhzh/foundry-shared';

import { isValidSkillName } from '@dhzh/foundry-shared';

import { DEFAULT_SETTINGS, normalizeSettings } from '../features/settings/contracts';
import {
  privateDirectory,
  syncDirectory,
  writeJsonAtomic,
  writeTextAtomic,
} from './files';
import { STORAGE_FORMAT_VERSION } from './models';
import type { Collections } from './models';

const COLLECTIONS = ['agents', 'providers'] as const;
type Collection = keyof Collections;
interface Change {
  file: string;
  value?: unknown;
  text?: string;
}
interface Journal {
  changes: Change[];
}
function isTextFilePath(relative: string): boolean {
  if ((/^instructions[/\\][^/\\]+\.md$/u).test(relative)) {
    return true;
  }
  const match = (/^skill[/\\]([^/\\]+)[/\\]SKILL\.md$/u).exec(relative);
  return Boolean(match && match[1] === match[1].trim() && isValidSkillName(match[1]));
}
function isAbandonedLock(directory: string): boolean {
  try {
    const owner = JSON.parse(readFileSync(path.join(directory, 'owner.json'), 'utf8')) as {
      pid: unknown;
    };
    if (typeof owner.pid !== 'number' || !Number.isSafeInteger(owner.pid) || owner.pid <= 0) {
      throw new Error('Invalid lock owner');
    }
    try {
      process.kill(owner.pid, 0);
      return false;
    } catch (error) {
      return (error as NodeJS.ErrnoException).code === 'ESRCH';
    }
  } catch {
    return Date.now() - statSync(directory).mtimeMs > 30_000;
  }
}
/**
Owns direct JSON file reads, process locking, atomic writes and redo recovery.
*/
export class FoundryStorage {
  private changes: Map<string, unknown> | null = null;
  private textChanges: Map<string, string | null> | null = null;
  private closed = false;
  private lockDepth = 0;
  readonly formatVersion = STORAGE_FORMAT_VERSION;
  constructor(readonly path: string) {
    privateDirectory(path);
    for (const collection of COLLECTIONS) {
      if (collection !== 'providers') {
        privateDirectory(this.collectionPath(collection));
      }
    }
  }

  private collectionPath(collection: Collection): string {
    return path.join(this.path, collection);
  }

  private recordPath(collection: Collection, id: string): string {
    if (!id || id.length > 200) {
      throw new Error('Invalid storage record ID');
    }
    return path.relative(this.path, path.join(this.collectionPath(collection), `${createHash('sha256').update(id).digest('hex')}.json`));
  }

  private textFilename(filename: string): string {
    const relative = path.relative(this.path, path.resolve(this.path, filename));
    if (
      relative.startsWith('..')
      || path.isAbsolute(relative)
      || !isTextFilePath(relative)
    ) {
      throw new Error('Invalid storage text filename');
    }
    return relative;
  }

  private locked<T>(action: () => T): T {
    if (this.closed) {
      throw new Error('Foundry storage is closed');
    }
    if (this.lockDepth > 0) {
      return action();
    }
    const directory = path.join(this.path, '.lock');
    const started = Date.now();
    for (;;) {
      try {
        mkdirSync(directory, { mode: 0o700 });
        try {
          writeFileSync(path.join(directory, 'owner.json'), JSON.stringify({ pid: process.pid }), { mode: 0o600 });
        } catch (error) {
          rmSync(directory, { recursive: true, force: true });
          throw error;
        }
        break;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
          throw error;
        }
        this.recoverLock(directory);
        if (Date.now() - started > 10_000) {
          throw new Error('Foundry storage is busy in another process', { cause: error });
        }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      }
    }
    try {
      this.recover();
      this.lockDepth = 1;
      this.initializeProviders();
      return action();
    } finally {
      this.lockDepth = 0;
      rmSync(directory, { recursive: true, force: true });
    }
  }

  private recoverLock(directory: string): void {
    try {
      const original = statSync(directory);
      if (!isAbandonedLock(directory)) {
        return;
      }
      const recoveryPath = path.join(directory, 'recovering');
      try {
        mkdirSync(recoveryPath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
          const recovery = statSync(recoveryPath);
          if (isAbandonedLock(recoveryPath) && statSync(recoveryPath).ino === recovery.ino) {
            rmSync(recoveryPath, { recursive: true, force: true });
          }
        }
        return;
      }
      writeFileSync(path.join(recoveryPath, 'owner.json'), JSON.stringify({ pid: process.pid }), { mode: 0o600, flag: 'wx' });
      // Recheck after acquiring the recovery guard: a contender may have
      // replaced the abandoned directory while this process was waiting.
      if (statSync(directory).ino !== original.ino || !isAbandonedLock(directory)) {
        rmSync(recoveryPath, { recursive: true, force: true });
        return;
      }
      rmSync(directory, { recursive: true, force: true });
    } catch {
      // Another process acquired/reclaimed the lock; retry normally.
    }
  }

  private recover(): void {
    const filename = path.join(this.path, '.transaction.json');
    if (!existsSync(filename)) {
      return;
    }
    const journal = JSON.parse(readFileSync(filename, 'utf8')) as Journal;
    this.applyJournal(journal);
  }

  private initializeProviders(): void {
    const filename = path.join(this.path, 'providers.json');
    const legacyDirectory = this.collectionPath('providers');
    if (!existsSync(filename)) {
      const files = existsSync(legacyDirectory)
        ? readdirSync(legacyDirectory).filter((file) => file.endsWith('.json'))
        : [];
      const records = files.map((file) => this.readRecord('providers', path.join('providers', file)));
      // Commit the collection and legacy deletions together so recovery can
      // finish migration after an interruption without duplicating records.
      const journal: Journal = {
        changes: [
          { file: 'providers.json', value: records },
          ...files.map((file) => ({ file: path.join('providers', file), value: null })),
        ],
      };
      writeJsonAtomic(path.join(this.path, '.transaction.json'), journal);
      this.applyJournal(journal);
    }
    if (!(existsSync(legacyDirectory) && readdirSync(legacyDirectory).length === 0)) {
      return;
    }

    rmdirSync(legacyDirectory);
    syncDirectory(this.path);
  }

  private readProviders(): Array<Collections['providers']> {
    const value: unknown = this.changes?.has('providers.json')
      ? this.changes.get('providers.json')
      : JSON.parse(readFileSync(path.join(this.path, 'providers.json'), 'utf8'));
    if (!Array.isArray(value)) {
      throw new TypeError('Invalid Foundry providers collection');
    }
    const ids = new Set<string>();
    for (const row of value) {
      if (!row || typeof row.id !== 'string' || ids.has(row.id)) {
        throw new Error('Invalid or duplicate provider ID');
      }
      this.recordPath('providers', row.id);
      ids.add(row.id);
    }
    return structuredClone(value) as Array<Collections['providers']>;
  }

  private applyJournal(journal: Journal): void {
    for (const change of journal.changes) {
      const filename = path.resolve(this.path, change.file);
      const relative = path.relative(this.path, filename);
      if (relative.startsWith('..') || path.isAbsolute(relative)
        // A committed record write can outlive the feature that created it.
        // Recover hashed record files without depending on active collections.
        || (!(/^(?:(?:settings|providers)\.json|[a-z][a-z-]*[/\\][a-f0-9]{64}\.json)$/u).test(relative)
          && !isTextFilePath(relative))) {
        throw new Error('Invalid storage recovery journal');
      }
      if (change.text !== undefined && change.value !== undefined) {
        throw new Error('Invalid storage recovery journal');
      }
      if (change.value === null) {
        rmSync(filename, { force: true });
        syncDirectory(path.dirname(filename));
      } else if (change.text !== undefined) {
        if (typeof change.text !== 'string') {
          throw new TypeError('Invalid storage recovery journal');
        }
        writeTextAtomic(filename, change.text);
      } else if (change.value === undefined) {
        throw new Error('Invalid storage recovery journal');
      } else {
        writeJsonAtomic(filename, change.value);
      }
    }
    rmSync(path.join(this.path, '.transaction.json'), { force: true });
    syncDirectory(this.path);
  }

  private readRecord<K extends Collection>(collection: K, filename: string): Collections[K] | undefined {
    let value: unknown;
    if (this.changes?.has(filename)) {
      value = this.changes.get(filename);
      if (value === null) {
        return undefined;
      }
    } else {
      const absolutePath = path.join(this.path, filename);
      if (!existsSync(absolutePath)) {
        return undefined;
      }
      value = JSON.parse(readFileSync(absolutePath, 'utf8')) as unknown;
    }
    const row = value as Collections[K];
    if (this.recordPath(collection, row.id) !== filename) {
      throw new Error('Invalid Foundry record');
    }
    return structuredClone(row);
  }

  all<K extends Collection>(collection: K): Array<Collections[K]> {
    return this.locked(() => {
      if (collection === 'providers') {
        return this.readProviders() as Array<Collections[K]>;
      }
      const directory = this.collectionPath(collection);
      const files = new Set(readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
        .map((entry) => path.relative(this.path, path.join(directory, entry.name))));
      if (this.changes) {
        const relativeDirectory = path.relative(this.path, directory);
        for (const filename of this.changes.keys()) {
          if (path.dirname(filename) === relativeDirectory) {
            files.add(filename);
          }
        }
      }
      const records: Array<Collections[K]> = [];
      for (const filename of files) {
        const row = this.readRecord(collection, filename);
        if (row) {
          records.push(row);
        }
      }
      return records;
    });
  }

  get<K extends Collection>(collection: K, id: string): Collections[K] | undefined {
    return this.locked(() => {
      const filename = this.recordPath(collection, id);
      return collection === 'providers'
        ? this.all(collection).find((row) => row.id === id)
        : this.readRecord(collection, filename);
    });
  }

  readSettings(): FoundrySettings {
    return this.locked(() => {
      if (this.changes?.has('settings.json')) {
        return normalizeSettings(this.changes.get('settings.json'));
      }
      const filename = path.join(this.path, 'settings.json');
      return existsSync(filename)
        ? normalizeSettings(JSON.parse(readFileSync(filename, 'utf8')) as unknown)
        : structuredClone(DEFAULT_SETTINGS);
    });
  }

  put<K extends Collection>(collection: K, record: Collections[K]): void {
    if (!this.changes) {
      throw new Error('Storage writes require a transaction');
    }
    const filename = this.recordPath(collection, record.id);
    if (collection === 'providers') {
      const rows = this.all(collection);
      const index = rows.findIndex((row) => row.id === record.id);
      if (index === -1) {
        rows.push(record);
      } else {
        rows[index] = record;
      }
      this.changes.set('providers.json', structuredClone(rows));
    } else {
      this.changes.set(filename, structuredClone(record));
    }
  }

  remove(
    collection: 'agents',
    id: string,
  ): void {
    if (!this.changes) {
      throw new Error('Storage writes require a transaction');
    }
    this.changes.set(this.recordPath(collection, id), null);
  }

  putTextFile(filename: string, contents: string): void {
    if (!this.changes || !this.textChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.textChanges.set(this.textFilename(filename), contents);
  }

  removeTextFile(filename: string): void {
    if (!this.changes || !this.textChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.textChanges.set(this.textFilename(filename), null);
  }

  setSettings(settings: FoundrySettings): void {
    if (!this.changes) {
      throw new Error('Storage writes require a transaction');
    }
    this.changes.set('settings.json', normalizeSettings(structuredClone(settings)));
  }

  transaction<T>(action: (storage: FoundryStorage) => T): T {
    return this.locked(() => {
      if (this.changes) {
        return action(this);
      }
      this.changes = new Map();
      this.textChanges = new Map();
      let committedResult: { value: T } | undefined;
      try {
        const result = action(this);
        if (result instanceof Promise) {
          throw new TypeError('Storage transactions must be synchronous');
        }
        const changes: Change[] = [
          ...[...this.changes].map(([file, value]) => ({ file, value })),
          ...[...this.textChanges].map(([file, value]) => value === null
            ? { file, value }
            : { file, text: value }),
        ];
        if (changes.length > 0) {
          const journal: Journal = { changes };
          writeJsonAtomic(path.join(this.path, '.transaction.json'), journal);
          committedResult = { value: result };
          this.applyJournal(journal);
        }
        return result;
      } catch (error) {
        if (committedResult) {
          // The durable transaction already committed. Finish recovery and
          // report its result once all writes have been applied successfully.
          this.recover();
          return committedResult.value;
        }
        throw error;
      } finally {
        this.changes = null;
        this.textChanges = null;
      }
    });
  }

  close(): void {
    this.closed = true;
  }
}

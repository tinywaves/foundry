import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import os from 'node:os';

import type { FoundrySettings } from '@dhzh/foundry-shared';

import { isSkillEntryPath, isValidSkillName } from '@dhzh/foundry-shared';

import { DEFAULT_SETTINGS, normalizeSettings } from '../features/settings/contracts';
import { AgentSkillLinks } from '../agents/skill-links';
import type { SkillLinkChange } from '../agents/skill-links';
import {
  privateDirectory,
  syncDirectory,
  writeJsonAtomic,
  writeBytesAtomic,
  writeTextAtomic,
} from './files';
import { STORAGE_FORMAT_VERSION } from './models';
import type { Collections } from './models';
import { isStorageDirectory, STORAGE_DIRECTORIES } from './directories';
import type { StorageDirectory } from './directories';
import { getAgentDefinitions } from '../features/agents/definitions';
import { validateAgentInstructionDocument, writeAgentInstructionDocument } from '../features/agents/external-file';

const COLLECTIONS = ['agents', 'providers'] as const;
const SKILL_DIRECTORY_PATTERN = new RegExp(String.raw`^${STORAGE_DIRECTORIES.skills}[/\\]([^/\\]+)$`, 'u');
const INSTRUCTION_FILE_PATTERN = new RegExp(String.raw`^${STORAGE_DIRECTORIES.instructions}[/\\][^/\\]+\.md$`, 'u');
type Collection = keyof Collections;
export interface StorageTreeEntry {
  path: string;
  // null denotes a directory; files contain their original bytes in base64.
  contents: string | null;
}
interface AgentInstructionChange {
  agentId: string;
  contents: string[];
  enabled: boolean;
}
interface Change {
  file: string;
  value?: unknown;
  text?: string;
  moveTo?: string;
  removeDirectory?: true;
  createDirectory?: true;
  removeEntry?: true;
  tree?: StorageTreeEntry[];
  bytes?: string;
}
interface Journal {
  changes: Change[];
  skillLinks?: SkillLinkChange | SkillLinkChange[];
  agentInstructions?: AgentInstructionChange[];
}
function isSkillDirectory(relative: string): boolean {
  const match = SKILL_DIRECTORY_PATTERN.exec(relative);
  return Boolean(match && match[1] === match[1].trim() && isValidSkillName(match[1]));
}
function isTextFilePath(relative: string): boolean {
  return INSTRUCTION_FILE_PATTERN.test(relative) || isSkillEntryFilename(relative);
}
function isSkillEntryFilename(relative: string): boolean {
  const segments = relative.split(path.sep);
  return segments[0] === STORAGE_DIRECTORIES.skills && segments.length > 2
    && segments[1] === segments[1].trim() && isValidSkillName(segments[1])
    && isSkillEntryPath(segments.slice(2).join('/'));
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
  private directoryChanges: Change[] | null = null;
  private skillLinkChanges: SkillLinkChange[] = [];
  private agentInstructionChanges: AgentInstructionChange[] = [];
  private readonly skillLinks: AgentSkillLinks;
  private closed = false;
  private lockDepth = 0;
  readonly formatVersion = STORAGE_FORMAT_VERSION;
  constructor(readonly path: string, private readonly agentHomeDirectory = os.homedir()) {
    this.skillLinks = new AgentSkillLinks(path, agentHomeDirectory);
    privateDirectory(path);
    for (const collection of COLLECTIONS) {
      if (collection !== 'providers') {
        privateDirectory(this.collectionPath(collection));
      }
    }
  }

  private collectionPath(collection: Collection): string {
    return path.join(this.path, collection === 'agents' ? STORAGE_DIRECTORIES.agents : collection);
  }

  private recordPath(collection: Collection, id: string): string {
    if (!id || id.length > 200) {
      throw new Error('Invalid storage record ID');
    }
    if (collection === 'agents') {
      if (!(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u).test(id)) {
        throw new Error('Invalid agent record ID');
      }
      return path.join(STORAGE_DIRECTORIES.agents, `${id}.json`);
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
      this.initializeAgents();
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

  private initializeAgents(): void {
    const changes: Change[] = [];
    const directory = this.collectionPath('agents');
    const entries = readdirSync(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !(/^[a-f0-9]{64}\.json$/u).test(entry.name)) {
        continue;
      }
      const legacy = path.join(STORAGE_DIRECTORIES.agents, entry.name);
      const record = JSON.parse(readFileSync(path.join(this.path, legacy), 'utf8')) as Collections['agents'];
      const destination = this.recordPath('agents', record.id);
      if (entry.name !== `${createHash('sha256').update(record.id).digest('hex')}.json`) {
        // A 64-character agent ID can itself be a valid readable filename.
        if (legacy === destination) {
          continue;
        }
        throw new Error('Invalid legacy agent record');
      }
      if (existsSync(path.join(this.path, destination))) {
        const current = JSON.parse(readFileSync(path.join(this.path, destination), 'utf8')) as unknown;
        if (JSON.stringify(current) !== JSON.stringify(record)) {
          throw new Error(`Conflicting legacy agent record: ${record.id}`);
        }
      } else {
        changes.push({ file: destination, value: record });
      }
      changes.push({ file: legacy, value: null });
    }
    if (changes.length === 0) {
      return;
    }
    const journal = { changes };
    writeJsonAtomic(path.join(this.path, '.transaction.json'), journal);
    this.applyJournal(journal);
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

  private assertLocalSkillPath(filename: string): void {
    const relative = path.relative(this.path, filename);
    if (!isSkillEntryFilename(relative)) {
      throw new Error('Invalid skill entry path');
    }
    let current = this.path;
    for (const segment of relative.split(path.sep)) {
      current = path.join(current, segment);
      try {
        if (lstatSync(current).isSymbolicLink()) {
          throw new Error('Cannot write through symbolic links in skill storage');
        }
      } catch (error) {
        if (Reflect.get(new Object(error), 'code') !== 'ENOENT') {
          throw error;
        }
        break;
      }
    }
  }

  private applyJournal(journal: Journal): void {
    for (const change of journal.changes) {
      if (change.tree !== undefined) {
        this.applyTreeChange(change);
        continue;
      }
      const filename = path.resolve(this.path, change.file);
      const relative = path.relative(this.path, filename);
      if (change.bytes !== undefined) {
        if (!isSkillEntryFilename(relative) || typeof change.bytes !== 'string'
          || Object.keys(change).some((key) => !['file', 'bytes'].includes(key))) {
          throw new Error('Invalid skill file journal');
        }
        this.assertLocalSkillPath(filename);
        writeBytesAtomic(filename, Buffer.from(change.bytes, 'base64'));
        continue;
      }
      if (change.createDirectory || change.removeEntry) {
        if (!isSkillEntryFilename(relative) || change.value !== undefined || change.text !== undefined
          || change.moveTo !== undefined || change.removeDirectory || (change.createDirectory && change.removeEntry)) {
          throw new Error('Invalid skill entry journal');
        }
        this.assertLocalSkillPath(filename);
        if (change.createDirectory) {
          privateDirectory(filename);
        } else {
          rmSync(filename, { recursive: true, force: true });
          syncDirectory(path.dirname(filename));
        }
        continue;
      }
      if (change.moveTo !== undefined || change.removeDirectory !== undefined) {
        this.applyDirectoryChange(change, relative);
        continue;
      }
      if (relative.startsWith('..') || path.isAbsolute(relative)
        // A committed record write can outlive the feature that created it.
        // Recover legacy hashed records and ID-named agents independently of active collections.
        || (!(/^(?:(?:settings|providers)\.json|[a-z][a-z-]*[/\\][a-f0-9]{64}\.json|agents[/\\][a-z0-9]+(?:-[a-z0-9]+)*\.json)$/u).test(relative)
          && !isTextFilePath(relative))) {
        throw new Error('Invalid storage recovery journal');
      }
      if (change.text !== undefined && change.value !== undefined) {
        throw new Error('Invalid storage recovery journal');
      }
      if (isSkillEntryFilename(relative)) {
        this.assertLocalSkillPath(filename);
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
    const instructionChanges = journal.agentInstructions ?? [];
    for (const change of instructionChanges) {
      const definition = getAgentDefinitions(this.agentHomeDirectory).find(({ id }) => id === change.agentId);
      if (!definition || typeof change.enabled !== 'boolean'
        || !Array.isArray(change.contents) || change.contents.some((content) => typeof content !== 'string')) {
        throw new Error('Invalid agent instruction journal');
      }
      writeAgentInstructionDocument(definition, change.contents, !change.enabled);
    }
    const linkChanges = journal.skillLinks ? (Array.isArray(journal.skillLinks) ? journal.skillLinks : [journal.skillLinks]) : [];
    for (const change of linkChanges) {
      this.skillLinks.apply(change);
    }
    rmSync(path.join(this.path, '.transaction.json'), { force: true });
    syncDirectory(this.path);
  }

  private validateTree(directory: string, entries: StorageTreeEntry[]): void {
    if (!isStorageDirectory(directory) || !Array.isArray(entries)) {
      throw new Error('Invalid storage replacement tree');
    }
    const paths = new Map<string, string | null>();
    for (const entry of entries) {
      if (!isSkillEntryPath(entry.path) || paths.has(entry.path)
        || (entry.contents !== null && typeof entry.contents !== 'string')) {
        throw new Error('Invalid storage tree entry');
      }
      paths.set(entry.path, entry.contents);
    }
    for (const filename of paths.keys()) {
      const parts = filename.split('/');
      for (let length = 1; length < parts.length; length++) {
        const parent = parts.slice(0, length).join('/');
        if (paths.has(parent) && paths.get(parent) !== null) {
          throw new Error('File occupies a storage tree directory');
        }
      }
    }
  }

  private applyTreeChange(change: Change): void {
    const entries = change.tree!;
    this.validateTree(change.file, entries);
    if (Object.keys(change).some((key) => !['file', 'tree'].includes(key))) {
      throw new Error('Invalid storage tree journal');
    }
    // Rebuild staging on every replay. The journal owns all bytes until replacement finishes.
    const staging = path.join(this.path, `.replace-${change.file}`);
    rmSync(staging, { recursive: true, force: true });
    privateDirectory(staging);
    for (const entry of entries) {
      const filename = path.join(staging, ...entry.path.split('/'));
      if (entry.contents === null) {
        privateDirectory(filename);
      } else {
        writeBytesAtomic(filename, Buffer.from(entry.contents, 'base64'));
      }
    }
    const destination = path.join(this.path, change.file);
    rmSync(destination, { recursive: true, force: true });
    renameSync(staging, destination);
    syncDirectory(this.path);
  }

  private skillDirectory(filename: string): string {
    const relative = path.relative(this.path, path.resolve(this.path, filename));
    if (!isSkillDirectory(relative)) {
      throw new Error('Invalid storage skill directory');
    }
    return relative;
  }

  private applyDirectoryChange(change: Change, relative: string): void {
    if (!isSkillDirectory(relative) || change.value !== undefined || change.text !== undefined
      || (change.moveTo !== undefined && change.removeDirectory !== undefined)) {
      throw new Error('Invalid storage directory journal');
    }
    const source = path.join(this.path, relative);
    if (change.moveTo !== undefined) {
      const destination = path.join(this.path, this.skillDirectory(change.moveTo));
      if (existsSync(source)) {
        if (!lstatSync(source).isDirectory() || lstatSync(source).isSymbolicLink()
          || existsSync(destination)) {
          throw new Error('Invalid storage directory move');
        }
        renameSync(source, destination);
      } else if (!existsSync(destination) || !lstatSync(destination).isDirectory()
        || lstatSync(destination).isSymbolicLink()) {
        throw new Error('Missing storage directory move');
      }
    } else if (change.removeDirectory === true) {
      // rm removes a symlink itself rather than following it into another folder.
      rmSync(source, { recursive: true, force: true });
    } else {
      throw new Error('Invalid storage directory journal');
    }
    syncDirectory(path.dirname(source));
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

  replaceTree(directory: StorageDirectory, entries: StorageTreeEntry[]): void {
    if (!this.directoryChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.validateTree(directory, entries);
    this.directoryChanges.push({ file: directory, tree: structuredClone(entries) });
  }

  syncAgentInstructions(changes: AgentInstructionChange[]): void {
    if (!this.changes) {
      throw new Error('Storage writes require a transaction');
    }
    for (const change of changes) {
      const definition = getAgentDefinitions(this.agentHomeDirectory).find(({ id }) => id === change.agentId);
      if (!definition) {
        throw new Error('Unknown agent');
      }
      validateAgentInstructionDocument(definition);
    }
    this.agentInstructionChanges.push(...structuredClone(changes));
  }

  linkedSkillNames(): string[] {
    return this.locked(() => this.skillLinks.linkedNames());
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

  createSkillFolder(filename: string): void {
    if (!this.directoryChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.assertLocalSkillPath(filename);
    this.directoryChanges.push({ file: path.relative(this.path, filename), createDirectory: true });
  }

  putSkillFile(filename: string, contents: string): void {
    if (!this.directoryChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.assertLocalSkillPath(filename);
    this.directoryChanges.push({ file: path.relative(this.path, filename), bytes: contents });
  }

  removeSkillEntry(filename: string): void {
    if (!this.directoryChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.assertLocalSkillPath(filename);
    this.directoryChanges.push({ file: path.relative(this.path, filename), removeEntry: true });
  }

  removeTextFile(filename: string): void {
    if (!this.changes || !this.textChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.textChanges.set(this.textFilename(filename), null);
  }

  moveSkillDirectory(source: string, destination: string): void {
    if (!this.directoryChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.directoryChanges.push({
      file: this.skillDirectory(source),
      moveTo: this.skillDirectory(destination),
    });
  }

  removeSkillDirectory(directory: string): void {
    if (!this.directoryChanges) {
      throw new Error('Storage writes require a transaction');
    }
    this.directoryChanges.push({ file: this.skillDirectory(directory), removeDirectory: true });
  }

  syncAgentSkillLinks(change: SkillLinkChange): void {
    if (!this.changes) {
      throw new Error('Storage writes require a transaction');
    }
    this.skillLinks.validate(change);
    this.skillLinkChanges.push(structuredClone(change));
  }

  listSkillAgents() {
    return this.skillLinks.targets();
  }

  discoverLinkedSkillAgents(name: string): string[] {
    return this.locked(() => this.skillLinks.assignedAgentIds(name));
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
      this.directoryChanges = [];
      let committedResult: { value: T } | undefined;
      try {
        const result = action(this);
        if (result instanceof Promise) {
          throw new TypeError('Storage transactions must be synchronous');
        }
        const changes: Change[] = [
          ...this.directoryChanges,
          ...[...this.changes].map(([file, value]) => ({ file, value })),
          ...[...this.textChanges].map(([file, value]) => value === null
            ? { file, value }
            : { file, text: value }),
        ];
        if (changes.length > 0 || this.skillLinkChanges.length > 0 || this.agentInstructionChanges.length > 0) {
          const journal: Journal = { changes, skillLinks: this.skillLinkChanges, agentInstructions: this.agentInstructionChanges };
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
        this.directoryChanges = null;
        this.skillLinkChanges = [];
        this.agentInstructionChanges = [];
      }
    });
  }

  close(): void {
    this.closed = true;
  }
}

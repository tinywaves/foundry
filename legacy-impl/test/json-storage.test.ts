import type { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { expect, it } from 'vitest';
import { ProviderRepository } from '../src/features/providers/repository';
import { createApiApp } from '../src/server/api';
import { updateSettings } from '../src/features/settings/repository';
import { openFoundryStorage } from '../src/storage/index';

it('starts with default JSON data without importing old files', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-defaults-'));
  try {
    const sqlitePath = path.join(directory, 'foundry.sqlite');
    await writeFile(sqlitePath, 'old SQLite data is not opened');
    const storage = openFoundryStorage(directory);
    expect(storage.readSettings().workspace['language-region'].language).toBe('system');
    expect(storage.all('providers')).toEqual([]);
    const providerData = JSON.parse(await readFile(path.join(directory, 'providers.json'), 'utf8'));
    expect(providerData).toEqual([]);
    expect(existsSync(path.join(directory, 'providers'))).toBe(false);
    expect(existsSync(path.join(directory, 'manifest.json'))).toBe(false);
    expect(await readFile(sqlitePath, 'utf8')).toBe('old SQLite data is not opened');
    storage.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('reads external file changes on the next request without reopening storage', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-direct-'));
  const storage = openFoundryStorage(directory);
  try {
    const app = createApiApp(storage);
    const initialResponse = await app.request('/api/settings');
    expect(await initialResponse.json()).toMatchObject({ workspace: { 'language-region': { language: 'system' } } });
    const settings = storage.readSettings();
    settings.workspace['language-region'].language = 'zh-CN';
    await writeFile(path.join(directory, 'settings.json'), JSON.stringify(settings));
    const updatedResponse = await app.request('/api/settings');
    expect(await updatedResponse.json()).toMatchObject({ workspace: { 'language-region': { language: 'zh-CN' } } });

    const providers = new ProviderRepository(storage);
    const saved = providers.save({ name: 'Before', protocol: 'openai-responses', baseURL: 'https://example.test/v1', apiKey: '', customModels: [] });
    const filename = path.join(directory, 'providers.json');
    await writeFile(filename, JSON.stringify([{ ...saved, name: 'After' }]));
    expect(providers.get(saved.id)?.name).toBe('After');
    expect(providers.list()[0].name).toBe('After');
    await writeFile(filename, '[]');
    expect(providers.get(saved.id)).toBeNull();
    expect(providers.list()).toEqual([]);
    expect(existsSync(path.join(directory, 'manifest.json'))).toBe(false);
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('keeps separate handles consistent and rolls back a failed transaction', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-handles-'));
  const storage = openFoundryStorage(directory);
  const other = openFoundryStorage(storage.path);
  try {
    updateSettings({ timezone: 'UTC' }, storage);
    updateSettings({ language: 'zh-CN' }, other);
    expect(storage.readSettings().workspace).toMatchObject({ 'language-region': { 'language': 'zh-CN', 'time-zone': 'UTC' } });
    expect(() => storage.transaction(() => {
      updateSettings({ timezone: 'Asia/Tokyo', language: 'ja-JP' }, storage);
      throw new Error('abort');
    })).toThrow('abort');
    expect(other.readSettings().workspace).toMatchObject({ 'language-region': { 'language': 'zh-CN', 'time-zone': 'UTC' } });
    expect(existsSync(path.join(directory, 'foundry.sqlite'))).toBe(false);
    const files = JSON.parse(await readFile(path.join(storage.path, 'settings.json'), 'utf8')) as unknown;
    expect(files).toEqual(storage.readSettings());
    const firstProviders = new ProviderRepository(storage);
    const otherProviders = new ProviderRepository(other);
    const input = { name: 'First', protocol: 'openai-responses' as const, baseURL: 'https://example.test/v1', apiKey: '', customModels: [] };
    const first = firstProviders.save(input);
    otherProviders.save({ ...input, name: 'Second' });
    expect(firstProviders.list()).toHaveLength(2);
    expect(() => storage.transaction(() => {
      firstProviders.save({ ...input, name: 'Rolled back' }, first.id);
      throw new Error('abort');
    })).toThrow('abort');
    expect(otherProviders.get(first.id)?.name).toBe('First');
    const providersStat = await stat(path.join(directory, 'providers.json'));
    expect(providersStat.mode & 0o777).toBe(0o600);
  } finally {
    storage.close();
    other.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it.each([false, true])('migrates legacy provider files after recovering prior writes (interrupted: %s)', async (interrupted) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-provider-migration-'));
  const storage = openFoundryStorage(directory);
  const repository = new ProviderRepository(storage);
  const input = { name: 'Legacy', protocol: 'openai-responses' as const, baseURL: 'https://example.test/v1', apiKey: 'legacy-secret', customModels: [{ id: 'model', displayName: null }] };
  const saved = repository.save(input);
  const deleted = repository.save({ ...input, name: 'Deleted' });
  repository.setStatus(deleted.id, 'deleted');
  const legacyRecords = storage.all('providers').map(({ avatar: _avatar, ...record }) => record);
  storage.close();
  try {
    await rm(path.join(directory, 'providers.json'));
    await mkdir(path.join(directory, 'providers'));
    for (const record of legacyRecords) {
      const file = path.join('providers', `${createHash('sha256').update(record.id).digest('hex')}.json`);
      await writeFile(path.join(directory, file), JSON.stringify(record));
      if (interrupted && record.id === saved.id) {
        await writeFile(path.join(directory, '.transaction.json'), JSON.stringify({
          changes: [{ file, value: { ...record, name: 'Recovered' } }],
        }));
      }
    }
    const reopened = openFoundryStorage(directory);
    try {
      const providers = new ProviderRepository(reopened);
      expect(providers.list()).toMatchObject([{ id: saved.id, name: interrupted ? 'Recovered' : 'Legacy', avatar: null, apiKey: 'legacy-secret', customModels: input.customModels }]);
      expect(reopened.all('providers')).toHaveLength(2);
      const providerData = JSON.parse(await readFile(path.join(directory, 'providers.json'), 'utf8'));
      expect(providerData).toEqual(reopened.all('providers'));
      expect(existsSync(path.join(directory, 'providers'))).toBe(false);
      expect(existsSync(path.join(directory, '.transaction.json'))).toBe(false);
    } finally {
      reopened.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('recovers an interrupted provider migration and removes the old directory', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-provider-recovery-'));
  const storage = openFoundryStorage(directory);
  const repository = new ProviderRepository(storage);
  const saved = repository.save({ name: 'Saved', protocol: 'openai-responses', baseURL: 'https://example.test/v1', apiKey: '', customModels: [] });
  const rows = storage.all('providers');
  storage.close();
  try {
    const file = path.join('providers', `${createHash('sha256').update(saved.id).digest('hex')}.json`);
    await mkdir(path.join(directory, 'providers'));
    await writeFile(path.join(directory, file), JSON.stringify(rows[0]));
    // The new collection has already been written; the legacy deletion has not.
    await writeFile(path.join(directory, '.transaction.json'), JSON.stringify({ changes: [
      { file: 'providers.json', value: rows },
      { file, value: null },
    ] }));
    const reopened = openFoundryStorage(directory);
    expect(reopened.all('providers')).toEqual(rows);
    expect(existsSync(path.join(directory, 'providers'))).toBe(false);
    reopened.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it.each([false, true])('recovers a dead-process lock (interrupted recovery: %s)', async (interruptedRecovery) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-lock-'));
  const storePath = directory;
  const initial = openFoundryStorage(storePath);
  initial.close();
  try {
    await mkdir(path.join(storePath, '.lock'));
    await writeFile(path.join(storePath, '.lock', 'owner.json'), JSON.stringify({ pid: 2_147_483_647 }));
    if (interruptedRecovery) {
      const recoveryPath = path.join(storePath, '.lock', 'recovering');
      await mkdir(recoveryPath);
      await writeFile(path.join(recoveryPath, 'owner.json'), JSON.stringify({ pid: 2_147_483_647 }));
    }
    const reopened = openFoundryStorage(storePath);
    updateSettings({ language: 'zh-CN' }, reopened);
    expect(reopened.readSettings().workspace['language-region'].language).toBe('zh-CN');
    expect(existsSync(path.join(storePath, '.lock'))).toBe(false);
    reopened.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it('completes an interrupted committed file transaction before reads', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-recovery-'));
  const storage = openFoundryStorage(directory);
  const settings = storage.readSettings();
  settings.workspace['language-region'].language = 'zh-CN';
  storage.close();
  try {
    await writeFile(path.join(directory, '.transaction.json'), JSON.stringify({ changes: [{ file: 'settings.json', value: settings }] }));
    const reopened = openFoundryStorage(directory);
    expect(reopened.readSettings().workspace['language-region'].language).toBe('zh-CN');
    expect(existsSync(path.join(reopened.path, '.transaction.json'))).toBe(false);
    reopened.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it('recovers committed records from a retired collection before reading current settings', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-retired-recovery-'));
  const storage = openFoundryStorage(directory);
  const settings = storage.readSettings();
  settings.workspace['language-region'].language = 'zh-CN';
  storage.close();
  const recordHash = createHash('sha256').update('record').digest('hex');
  const file = path.join('retired-records', `${recordHash}.json`);
  try {
    await writeFile(path.join(directory, '.transaction.json'), JSON.stringify({ changes: [
      { file, value: { id: 'record', committed: true } },
      { file: 'settings.json', value: settings },
    ] }));
    const reopened = openFoundryStorage(directory);
    try {
      expect(reopened.readSettings().workspace['language-region'].language).toBe('zh-CN');
      const recovered = await readFile(path.join(directory, file), 'utf8');
      expect(JSON.parse(recovered)).toEqual({ id: 'record', committed: true });
      expect(existsSync(path.join(directory, '.transaction.json'))).toBe(false);
    } finally {
      reopened.close();
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it('serializes competing processes without losing provider records', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-processes-'));
  const storePath = directory;
  const initial = openFoundryStorage(storePath);
  initial.close();
  const script = `
    import { openFoundryStorage } from './src/storage/index.ts';
    import { ProviderRepository } from './src/features/providers/repository.ts';
    const storage = openFoundryStorage(process.argv[1]);
    const repository = new ProviderRepository(storage);
    process.stdout.write('ready\\n');
    process.stdin.once('data', () => {
      try { repository.save({ name: 'Concurrent provider', protocol: 'openai-responses', baseURL: 'https://example.test/v1', apiKey: '', customModels: [] }); process.stdout.write('created\\n'); }
      catch (error) { process.stdout.write(error.code + '\\n'); }
      finally { storage.close(); process.stdin.pause(); }
    });
  `;
  const children = Array.from({ length: 3 }, () => spawn(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script, storePath], { stdio: ['pipe', 'pipe', 'pipe'] }));
  const output = children.map(() => '');
  try {
    await Promise.all(children.map((child, i) => new Promise<void>((resolve, reject) => {
      child.stdout.on('data', (data: Buffer) => {
        output[i] += data.toString();
        if (output[i].includes('ready')) {
          resolve();
        }
      });
      child.once('error', reject);
      child.once('exit', (code) => {
        if (code !== 0) {
          reject(new Error(`worker exited ${code}`));
        }
      });
    })));
    const exits = children.map((child) => once(child, 'exit'));
    for (const child of children) {
      child.stdin.end('go');
    }
    expect(await Promise.all(exits)).toEqual([[0, null], [0, null], [0, null]]);
    expect(output.filter((value) => value.includes('created'))).toHaveLength(3);
    const reopened = openFoundryStorage(storePath);
    const repository = new ProviderRepository(reopened);
    expect(repository.list()).toHaveLength(3);
    expect(new Set(repository.list().map(({ id }) => id)).size).toBe(3);
    reopened.close();
  } finally {
    for (const child of children) {
      if (child.exitCode === null) {
        child.kill();
      }
    }
    await rm(directory, { recursive: true, force: true });
  }
});

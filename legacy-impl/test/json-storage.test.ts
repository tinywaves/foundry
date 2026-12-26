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
import { defaultAgentRecord } from '../src/features/agents/repository';
import { openFoundryStorage } from '../src/storage/index';

it('starts with default JSON data without importing old files', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-defaults-'));
  try {
    const sqlitePath = path.join(directory, 'foundry.sqlite');
    await writeFile(sqlitePath, 'old SQLite data is not opened');
    const storage = openFoundryStorage(directory);
    expect(storage.all('agents')).toEqual([]);
    expect(existsSync(path.join(directory, 'manifest.json'))).toBe(false);
    expect(await readFile(sqlitePath, 'utf8')).toBe('old SQLite data is not opened');
    storage.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('reads external file changes on the next lookup without reopening storage', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-direct-'));
  const storage = openFoundryStorage(directory);
  try {
    const record = defaultAgentRecord('chatgpt');
    storage.transaction(() => storage.put('agents', record));
    const filename = path.join(directory, 'agents', 'chatgpt.json');
    const updated = { ...record, instructions: { ...record.instructions, enabled: true } };
    await writeFile(filename, JSON.stringify(updated));
    expect(storage.get('agents', record.id)).toEqual(updated);
    expect(storage.all('agents')).toEqual([updated]);
    await rm(filename);
    expect(storage.get('agents', record.id)).toBeUndefined();
    expect(storage.all('agents')).toEqual([]);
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
    expect(existsSync(path.join(directory, 'foundry.sqlite'))).toBe(false);
    const first = defaultAgentRecord('chatgpt');
    storage.transaction(() => storage.put('agents', first));
    other.transaction(() => other.put('agents', defaultAgentRecord('claude')));
    expect(storage.all('agents')).toHaveLength(2);
    expect(() => storage.transaction(() => {
      storage.remove('agents', first.id);
      throw new Error('abort');
    })).toThrow('abort');
    expect(other.get('agents', first.id)).toEqual(first);
    const file = await stat(path.join(directory, 'agents', 'chatgpt.json'));
    expect(file.mode & 0o777).toBe(0o600);
  } finally {
    storage.close();
    other.close();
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
    expect(reopened.all('agents')).toEqual([]);
    expect(existsSync(path.join(storePath, '.lock'))).toBe(false);
    reopened.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it('completes an interrupted committed file transaction before reads', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-recovery-'));
  const storage = openFoundryStorage(directory);
  const record = defaultAgentRecord('chatgpt');
  storage.close();
  try {
    const changes = [{ file: path.join('agents', 'chatgpt.json'), value: record }];
    await writeFile(path.join(directory, '.transaction.json'), JSON.stringify({ changes, agentInstructions: [] }));
    const reopened = openFoundryStorage(directory);
    expect(reopened.get('agents', record.id)).toEqual(record);
    expect(existsSync(path.join(reopened.path, '.transaction.json'))).toBe(false);
    reopened.close();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it.each(['tree', 'agentInstructions'])('rejects retired %s operations before replaying any writes', async (operation) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-retired-'));
  try {
    const journal = path.join(directory, '.transaction.json');
    const file = path.join('agents', 'chatgpt.json');
    const change = { file, value: defaultAgentRecord('chatgpt') };
    const pending = JSON.stringify(operation === 'tree'
      ? { changes: [change, { file: 'instructions', tree: [] }] }
      : { changes: [change], agentInstructions: [{ agentId: 'chatgpt', contents: [], enabled: false }] });
    await writeFile(journal, pending);
    expect(() => openFoundryStorage(directory)).toThrow('Unsupported storage recovery journal');
    expect(existsSync(path.join(directory, file))).toBe(false);
    expect(await readFile(journal, 'utf8')).toBe(pending);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it('recovers committed records from a retired collection during startup', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-retired-recovery-'));
  const storage = openFoundryStorage(directory);
  storage.close();
  const recordHash = createHash('sha256').update('record').digest('hex');
  const file = path.join('retired-records', `${recordHash}.json`);
  try {
    await writeFile(path.join(directory, '.transaction.json'), JSON.stringify({ changes: [{ file, value: { id: 'record', committed: true } }] }));
    const reopened = openFoundryStorage(directory);
    try {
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
it('serializes competing processes without losing agent records', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'foundry-json-processes-'));
  const storePath = directory;
  const initial = openFoundryStorage(storePath);
  initial.close();
  const script = `
    import { openFoundryStorage } from './src/storage/index.ts';
    import { defaultAgentRecord } from './src/features/agents/repository.ts';
    const storage = openFoundryStorage(process.argv[1]);
    const record = defaultAgentRecord('agent-' + process.pid);
    process.stdout.write('ready\\n');
    process.stdin.once('data', () => {
      try {
        storage.transaction(() => storage.put('agents', record));
        process.stdout.write('created\\n');
      }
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
    const records = reopened.all('agents');
    expect(records).toHaveLength(3);
    expect(new Set(records.map(({ id }) => id)).size).toBe(3);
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

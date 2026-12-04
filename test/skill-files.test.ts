import { Buffer } from 'node:buffer';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { SkillFileNode } from '@dhzh/foundry-shared';
import { expect, it, onTestFinished } from 'vitest';

import { SkillsService } from '../src/features/skills/service';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';

async function setup() {
  const home = await mkdtemp(path.join(os.tmpdir(), 'foundry-snapshot-'));
  const storage = openFoundryStorage(path.join(home, '.foundry'), home);
  const service = new SkillsService(storage);
  service.create({ name: 'snapshot', description: 'Whole skill' });
  const app = createApiApp(storage);
  const root = path.join(storage.path, 'skills', 'snapshot');
  onTestFinished(async () => {
    storage.close();
    await rm(home, { recursive: true, force: true });
  });
  const save = (files: unknown) => app.request('/api/skills/snapshot', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ files }) });
  return { home, root, storage, service, app, save };
}

it('reads the complete nested skill and commits additions, edits and deletions in one save', async () => {
  const { home, root, service, app, save } = await setup();
  service.setAssignment('snapshot', 'chatgpt', true);
  const metadata = '---\r\n# Keep metadata comment\r\nname: snapshot\r\ndescription: Whole skill\r\nlicense: MIT\r\n---\r\n';
  await writeFile(path.join(root, 'SKILL.md'), `${metadata}Original\n`);
  await mkdir(path.join(root, 'scripts'));
  await writeFile(path.join(root, 'scripts', 'old.js'), 'old\n');
  await writeFile(path.join(root, 'delete.txt'), 'Delete only on save');
  const read = await app.request('/api/skills/snapshot');
  expect(await read.json()).toMatchObject({
    name: 'snapshot',
    files: expect.arrayContaining([
      { path: 'SKILL.md', content: `${metadata}Original\n` },
      { path: 'scripts', children: [{ path: 'scripts/old.js', content: 'old\n' }] },
    ]),
  });
  const draft: SkillFileNode[] = [
    { path: 'SKILL.md', content: `${metadata.replace('Whole skill', 'Edited metadata')}\n# Updated\r\n` },
    { path: 'scripts', children: [{ path: 'scripts/foo.js', content: '\u{FEFF}const value = "你好";\r\n' }] },
    { path: 'empty', children: [] },
  ];
  expect(existsSync(path.join(root, 'delete.txt'))).toBe(true);
  expect(existsSync(path.join(root, 'scripts', 'foo.js'))).toBe(false);
  const saved = await save(draft);
  expect(saved.status).toBe(200);
  expect(await saved.json()).toMatchObject({ name: 'snapshot', files: expect.arrayContaining(draft) });
  expect(existsSync(path.join(root, 'delete.txt'))).toBe(false);
  expect(existsSync(path.join(root, 'scripts', 'old.js'))).toBe(false);
  expect(existsSync(path.join(root, 'empty'))).toBe(true);
  expect(await readFile(path.join(root, 'SKILL.md'), 'utf8')).toBe(draft[0]?.content);
  expect(service.get('snapshot').description).toBe('Edited metadata');
  expect(await readFile(path.join(home, '.agents', 'skills', 'snapshot', 'scripts', 'foo.js'), 'utf8')).toBe('\u{FEFF}const value = "你好";\r\n');
  const second = await save(draft);
  expect(second.status).toBe(200);
  expect(service.assignments().skills).toEqual([{ name: 'snapshot', agentIds: ['chatgpt'] }]);
});

it('rejects malformed snapshots without partially editing or deleting files', async () => {
  const { root, save } = await setup();
  await writeFile(path.join(root, 'keep.txt'), 'Keep');
  const primary = { path: 'SKILL.md', content: 'Edited' };
  const invalid = [
    [],
    [primary, primary],
    [primary, { path: '../escape', content: '' }],
    [primary, { path: 'folder', children: [{ path: 'misplaced.txt', content: '' }] }],
    [primary, { path: 'both', content: '', children: [] }],
    [primary, { path: 'unknown.bin', content: null }],
    [primary, { path: 'large.txt', content: 'x'.repeat(2 * 1024 * 1024 + 1) }],
  ];
  for (const files of invalid) {
    const response = await save(files);
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await readFile(path.join(root, 'keep.txt'), 'utf8')).toBe('Keep');
    expect(await readFile(path.join(root, 'SKILL.md'), 'utf8')).not.toContain('Edited');
  }
});

it('preserves binary and oversized files as opaque nodes without reading or overwriting their bytes', async () => {
  const { root, service, save } = await setup();
  const binary = Buffer.from([0x89, 0x50, 0x00, 0xFF]);
  await writeFile(path.join(root, 'image.png'), binary);
  await writeFile(path.join(root, 'large.txt'), 'x'.repeat(2 * 1024 * 1024 + 1));
  const snapshot = service.detail('snapshot');
  expect(snapshot.files).toContainEqual({ path: 'image.png', content: null });
  expect(snapshot.files).toContainEqual({ path: 'large.txt', content: null });
  const response = await save([...snapshot.files, { path: 'new.md', content: 'New' }]);
  expect(response.status).toBe(200);
  expect(await readFile(path.join(root, 'image.png'))).toEqual(binary);
  const large = await readFile(path.join(root, 'large.txt'));
  expect(large.length).toBe(2 * 1024 * 1024 + 1);
});

it('rejects writing through symlinks and preserves external data when a folder is removed', async () => {
  const { home, root, service, save } = await setup();
  const primary = service.detail('snapshot').files;
  const outside = path.join(home, 'outside');
  await mkdir(outside);
  await writeFile(path.join(outside, 'keep.txt'), 'Keep');
  await symlink(outside, path.join(root, 'linked'), 'dir');
  const invalid = await save([...primary, { path: 'linked', children: [{ path: 'linked/keep.txt', content: 'Overwrite' }] }]);
  expect(invalid.status).toBe(400);
  await mkdir(path.join(root, 'folder'));
  await symlink(outside, path.join(root, 'folder', 'link'), 'dir');
  const saved = await save(primary);
  expect(saved.status).toBe(200);
  expect(await readFile(path.join(outside, 'keep.txt'), 'utf8')).toBe('Keep');
  expect(service.detail('snapshot').files).toEqual(primary);
});

it('recovers a whole-skill journal with folders, changed source and deleted entries', async () => {
  const { home, root, storage } = await setup();
  await writeFile(path.join(root, 'deleted.txt'), 'Old');
  storage.close();
  await writeFile(path.join(storage.path, '.transaction.json'), JSON.stringify({ changes: [
    { file: 'skills/snapshot/deleted.txt', removeEntry: true },
    { file: 'skills/snapshot/scripts', createDirectory: true },
    { file: 'skills/snapshot/scripts/foo.ts', text: 'export const value = 1;\n' },
  ] }));
  const reopened = openFoundryStorage(storage.path, home);
  onTestFinished(() => reopened.close());
  expect(existsSync(path.join(root, 'deleted.txt'))).toBe(false);
  expect(await readFile(path.join(root, 'scripts', 'foo.ts'), 'utf8')).toBe('export const value = 1;\n');
});

it.each([
  '# Missing frontmatter',
  '---\nname: snapshot\ndescription: [invalid\n---\nBody',
  '---\nname: renamed\ndescription: Valid description\n---\nBody',
  '---\nname: snapshot\n---\nBody',
])('rejects invalid primary metadata without changing any file (%#)', async (content) => {
  const { root, service, save } = await setup();
  const original = service.detail('snapshot').files;
  await writeFile(path.join(root, 'keep.txt'), 'Keep');
  const response = await save([{ path: 'added.txt', content: 'New' }, { path: 'SKILL.md', content }]);
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'INVALID_SKILL_INPUT' } });
  expect(await readFile(path.join(root, 'keep.txt'), 'utf8')).toBe('Keep');
  expect(existsSync(path.join(root, 'added.txt'))).toBe(false);
  expect(service.detail('snapshot').files).toEqual(expect.arrayContaining(original));
});

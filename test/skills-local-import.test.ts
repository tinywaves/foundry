import { Buffer } from 'node:buffer';
import { existsSync } from 'node:fs';
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import yazl from 'yazl';

import { openFoundryStorage } from '../src/storage/index';
import { createApiApp } from '../src/server/api';
import { SkillsService } from '../src/features/skills/service';
import { validateLocalSkill } from '../src/features/skills/contracts';
import { SKILL_FILE_MAX_BYTES, SKILL_IMPORT_MAX_BYTES, SKILL_IMPORT_MAX_ENTRIES } from '../packages/shared/src/skills';

const markdown = '---\nname: local-skill\ndescription: Imported skill\nlicense: MIT\nmetadata:\n  author: Test\n---\n# Original body\r\n';
const entry = (file: string, contents: string | Buffer | null = '') => ({
  path: file,
  contents: contents === null ? null : Buffer.from(contents).toString('base64'),
});

async function setup() {
  const home = await mkdtemp(path.join(os.tmpdir(), 'foundry-local-skill-'));
  const storage = openFoundryStorage(path.join(home, '.foundry'), home);
  onTestFinished(async () => {
    storage.close();
    await rm(home, { recursive: true, force: true });
  });
  const app = createApiApp(storage);
  const importPath = (source: unknown) => app.request('/api/skills/import/local', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ path: source }),
  });
  const source = path.join(home, 'source');
  const writeSource = async (entries: Array<{ path: string; contents: string | null }>) => {
    await mkdir(source, { recursive: true });
    for (const entry of entries) {
      const filename = path.join(source, entry.path);
      if (entry.contents === null) {
        await mkdir(filename, { recursive: true });
      } else {
        await mkdir(path.dirname(filename), { recursive: true });
        await writeFile(filename, Buffer.from(entry.contents, 'base64'));
      }
    }
  };
  const upload = async (entries: Array<{ path: string; contents: string | null }>) => {
    await writeSource(entries);
    return importPath(source);
  };
  return { home, storage, app, upload, writeSource, importPath, source };
}

async function archive(files: Array<{ path: string; contents: string | Buffer | null; isSymlink?: boolean }>, isSymlinkEntry = false) {
  const zip = new yazl.ZipFile();
  for (const file of files) {
    if (file.contents === null) {
      zip.addEmptyDirectory(file.path);
    } else {
      zip.addBuffer(Buffer.from(file.contents), file.path, isSymlinkEntry || file.isSymlink ? { mode: 0o12_0777 } : undefined);
    }
  }
  zip.end();
  const chunks: Buffer[] = [];
  for await (const chunk of zip.outputStream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

it('imports a complete tree preserving frontmatter, binary assets, empty folders and private permissions', async () => {
  const { storage, home, upload } = await setup();
  const binary = Buffer.from([0, 255, 128, 1]);
  const response = await upload([entry('SKILL.md', markdown), entry('assets/logo.bin', binary), entry('empty', null)]);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ imported: [{ name: 'local-skill', description: 'Imported skill', content: '# Original body\r\n' }], skipped: [] });
  const root = path.join(storage.path, 'skills', 'local-skill');
  expect(await readFile(path.join(root, 'SKILL.md'), 'utf8')).toBe(markdown);
  expect(await readFile(path.join(root, 'assets/logo.bin'))).toEqual(binary);
  const emptyDirectory = await lstat(path.join(root, 'empty'));
  expect(emptyDirectory.isDirectory()).toBe(true);
  const rootStat = await lstat(root);
  expect(rootStat.mode & 0o777).toBe(0o700);
  const assetStat = await lstat(path.join(root, 'assets/logo.bin'));
  expect(assetStat.mode & 0o777).toBe(0o600);
  expect(new SkillsService(storage).detail('local-skill').files).toContainEqual({ path: 'assets', children: [{ path: 'assets/logo.bin', content: null }] });
  expect(existsSync(path.join(home, '.agents'))).toBe(false);
  expect(existsSync(path.join(home, '.claude'))).toBe(false);
  const conflictResponse = await upload([entry('SKILL.md', markdown)]);
  expect(conflictResponse.status).toBe(409);
  expect(await readFile(path.join(root, 'assets/logo.bin'))).toEqual(binary);
});

it.each(['directory', 'file', 'symlink'])('refuses an occupied destination (%s)', async (kind) => {
  const { storage, home, upload } = await setup();
  const root = path.join(storage.path, 'skills', 'local-skill');
  await mkdir(path.dirname(root));
  switch (kind) {
    case 'directory': {
      await mkdir(root);

      break;
    }
    case 'file': {
      await writeFile(root, 'Keep');

      break;
    }
    case 'symlink': {
      await symlink(path.join(home, 'missing'), root);

      break;
    }
  // No default
  }
  const conflictResponse = await upload([entry('SKILL.md', markdown)]);
  expect(conflictResponse.status).toBe(409);
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(false);
  const occupied = await lstat(root);
  expect(occupied.isSymbolicLink()).toBe(kind === 'symlink');
});

it.each([
  [],
  [entry('README.md', 'No entry')],
  [entry('SKILL.md', 'No frontmatter')],
  [entry('SKILL.md', '---\nname: Bad Name\ndescription: invalid\n---\n')],
  [entry('SKILL.md', '---\nname: local-skill\n---\n')],
  [entry('SKILL.md', '---\nname: a\nname: b\ndescription: duplicate\n---\n')],
  [entry('SKILL.md', Buffer.from([255]))],
  [entry('SKILL.md', markdown), entry('../outside', 'Escape')],
  [entry('SKILL.md', markdown), entry('/absolute', '')],
  [entry('SKILL.md', markdown), entry('assets\\bad', '')],
  [entry('SKILL.md', markdown), entry('SKILL.md', 'Duplicate')],
  [entry('SKILL.md', markdown), entry('skill.md', 'Case collision')],
  [entry('SKILL.md', markdown), entry('assets', 'File'), entry('assets/file', '')],
  [entry('SKILL.md', markdown), { path: 'bad', contents: 'Not base64!' }],
].map((entries) => ({ entries })))('validates the full local tree before storage writes (%#)', ({ entries }) => {
  expect(() => validateLocalSkill({ entries })).toThrow();
});

it.each([undefined, '', 'relative/SKILL.md', 123, '/missing-source', '/source\0'])('rejects invalid or inaccessible source paths (%s)', async (source) => {
  const { storage, importPath } = await setup();
  const response = await importPath(source);
  expect(response.status).toBe(400);
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('rejects a standalone SKILL.md and preserves the source', async () => {
  const { home, storage, importPath } = await setup();
  const source = path.join(home, 'SKILL.md');
  await writeFile(source, markdown);
  await writeFile(path.join(home, 'private.txt'), 'Do not copy siblings');
  const response = await importPath(source);
  expect(response.status).toBe(400);
  expect(await readFile(source, 'utf8')).toBe(markdown);
  expect(existsSync(path.join(storage.path, 'skills/local-skill/private.txt'))).toBe(false);
});

it('rejects directory symlinks and child symlinks without writing a partial skill', async () => {
  const { source, home, storage, importPath } = await setup();
  await mkdir(source);
  await writeFile(path.join(source, 'SKILL.md'), markdown);
  await writeFile(path.join(home, 'outside'), 'Outside source');
  await symlink(path.join(home, 'outside'), path.join(source, 'link'));
  const response = await importPath(source);
  expect(response.status).toBe(400);
  const alias = path.join(home, 'alias');
  await symlink(source, alias, 'dir');
  const aliasResponse = await importPath(alias);
  expect(aliasResponse.status).toBe(400);
  expect(await aliasResponse.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_SYMLINK_SOURCE' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it.each(['', 'wrapper/'])('imports zip archives with a direct or wrapped entry (%s)', async (prefix) => {
  const { home, storage, importPath } = await setup();
  const bytes = await archive([
    { path: `${prefix}SKILL.md`, contents: markdown },
    { path: `${prefix}scripts/run.sh`, contents: '#!/bin/sh\necho hello\n' },
    { path: `${prefix}empty`, contents: null },
  ]);
  const archivePath = path.join(home, 'local.skill');
  await writeFile(archivePath, bytes);
  const response = await importPath(archivePath);
  expect(response.status).toBe(201);
  expect(await readFile(path.join(storage.path, 'skills/local-skill/SKILL.md'), 'utf8')).toBe(markdown);
  const emptyDirectory = await lstat(path.join(storage.path, 'skills/local-skill/empty'));
  expect(emptyDirectory.isDirectory()).toBe(true);
});

it('rejects malformed archives and symbolic links', async () => {
  const { home, storage, importPath } = await setup();
  for (const bytes of [Buffer.from('not a zip'), await archive([{ path: 'SKILL.md', contents: markdown }], true)]) {
    const archivePath = path.join(home, 'local.skill');
    await writeFile(archivePath, bytes);
    const response = await importPath(archivePath);
    expect(response.status).toBe(400);
  }
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('limits expanded archive bytes and entry counts before committing', async () => {
  const { home, storage, importPath } = await setup();
  const bytes = await archive([{ path: 'SKILL.md', contents: markdown }, { path: 'large', contents: Buffer.alloc(SKILL_IMPORT_MAX_BYTES + 1) }]);
  const archivePath = path.join(home, 'local.skill');
  await writeFile(archivePath, bytes);
  const response = await importPath(archivePath);
  expect(response.status).toBe(413);
  expect(() => validateLocalSkill({ entries: Array.from({ length: SKILL_IMPORT_MAX_ENTRIES + 1 }, (_, index) => entry(`file${index}`)) })).toThrow();
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('uses a dedicated error when SKILL.md exceeds the editable text limit', () => {
  const oversized = `${markdown}${'x'.repeat(SKILL_FILE_MAX_BYTES)}`;
  expect(() => validateLocalSkill({ entries: [entry('SKILL.md', oversized)] })).toThrow(
    expect.objectContaining({ code: 'SKILL_IMPORT_SKILL_MD_TOO_LARGE', status: 413 }),
  );
});

it('replays imported binary files after an interrupted transaction', async () => {
  const { storage } = await setup();
  const root = 'skills/local-skill';
  const changes = [
    { file: `${root}/SKILL.md`, bytes: Buffer.from(markdown).toString('base64') },
    { file: `${root}/asset.bin`, bytes: Buffer.from([0, 255, 1]).toString('base64') },
    { file: `${root}/empty`, createDirectory: true },
  ];
  await writeFile(path.join(storage.path, '.transaction.json'), JSON.stringify({ changes }));
  expect(new SkillsService(storage).get('local-skill').description).toBe('Imported skill');
  expect(await readFile(path.join(storage.path, root, 'asset.bin'))).toEqual(Buffer.from([0, 255, 1]));
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(false);
});

it('imports a direct child skill when the selected folder has no root SKILL.md, preserving complete resources', async () => {
  const { source, storage, upload } = await setup();
  const response = await upload([
    entry('README.md', 'Ignored collection file'),
    entry('nested/SKILL.md', markdown),
    entry('nested/assets/deep/file.bin', Buffer.from([0, 255, 1])),
    entry('nested/empty', null),
  ]);
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ imported: [{ name: 'local-skill' }], skipped: [] });
  expect(await readFile(path.join(source, 'nested/SKILL.md'), 'utf8')).toBe(markdown);
  expect(await readFile(path.join(storage.path, 'skills/local-skill/assets/deep/file.bin'))).toEqual(Buffer.from([0, 255, 1]));
  const empty = await lstat(path.join(storage.path, 'skills/local-skill/empty'));
  expect(empty.isDirectory()).toBe(true);
  expect(existsSync(path.join(storage.path, 'skills/local-skill/README.md'))).toBe(false);
});

it('gives the selected folder root priority and copies nested Skills as resources', async () => {
  const { storage, upload } = await setup();
  const response = await upload([
    entry('SKILL.md', markdown),
    entry('nested/SKILL.md', markdown.replace('local-skill', 'nested-skill')),
  ]);
  expect(await response.json()).toMatchObject({ imported: [{ name: 'local-skill' }], skipped: [] });
  expect(existsSync(path.join(storage.path, 'skills/nested-skill'))).toBe(false);
  expect(await readFile(path.join(storage.path, 'skills/local-skill/nested/SKILL.md'), 'utf8')).toContain('nested-skill');
});

it('does not fall back to child folders when the selected root SKILL.md has invalid metadata', async () => {
  const { storage, upload } = await setup();
  const response = await upload([entry('SKILL.md', '# Invalid'), entry('valid/SKILL.md', markdown)]);
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_INVALID_METADATA' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('checks only direct child folders, skipping invalid and conflicting candidates while continuing imports', async () => {
  const { source, home, storage, writeSource, importPath } = await setup();
  new SkillsService(storage).create({ name: 'existing', description: 'Keep existing' });
  await writeSource([
    entry('a-conflict/SKILL.md', markdown.replace('local-skill', 'existing')),
    entry('b-invalid/SKILL.md', '# Invalid'),
    entry('c-deeper/nested/SKILL.md', markdown.replace('local-skill', 'too-deep')),
    entry('d-missing/README.md', '# Missing'),
    entry('e-linked/SKILL.md', markdown.replace('local-skill', 'linked')),
    entry('f-valid/SKILL.md', markdown.replace('local-skill', 'first-valid')),
    entry('g-valid/SKILL.md', markdown.replace('local-skill', 'last-valid')),
  ]);
  await writeFile(path.join(home, 'outside'), 'Keep outside');
  await symlink(path.join(home, 'outside'), path.join(source, 'e-linked/link'));
  await symlink(path.join(source, 'f-valid'), path.join(source, 'h-alias'), 'dir');
  const response = await importPath(source);
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({
    imported: [{ name: 'first-valid' }, { name: 'last-valid' }],
    skipped: [
      { source: 'a-conflict', code: 'SKILL_NAME_CONFLICT' },
      { source: 'b-invalid', code: 'SKILL_IMPORT_INVALID_METADATA' },
      { source: 'c-deeper', code: 'SKILL_IMPORT_MISSING_SKILL_MD' },
      { source: 'd-missing', code: 'SKILL_IMPORT_MISSING_SKILL_MD' },
      { source: 'e-linked', code: 'SKILL_IMPORT_UNSUPPORTED_ENTRIES' },
      { source: 'h-alias', code: 'SKILL_IMPORT_UNSUPPORTED_ENTRIES' },
    ],
  });
  expect(new SkillsService(storage).list().map(({ name }) => name)).toEqual(['existing', 'first-valid', 'last-valid']);
  expect(new SkillsService(storage).get('existing').description).toBe('Keep existing');
  expect(await readFile(path.join(home, 'outside'), 'utf8')).toBe('Keep outside');
});

it('returns skipped results for child folders without discovering grandchildren', async () => {
  const { storage, upload } = await setup();
  const response = await upload([entry('deeper/nested/SKILL.md', markdown), entry('empty', null)]);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ imported: [], skipped: [{ source: 'deeper' }, { source: 'empty' }] });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('rejects a selected folder without child folder candidates', async () => {
  const { storage, upload } = await setup();
  const response = await upload([entry('README.md', '# No Skills')]);
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_NO_SKILLS' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('bounds aggregate child folder bytes before committing any candidates', async () => {
  const { source, storage, writeSource, importPath } = await setup();
  await writeSource([entry('first/SKILL.md', '# Invalid'), entry('first/large', ''), entry('second/SKILL.md', '# Invalid'), entry('second/large', '')]);
  await writeFile(path.join(source, 'first/SKILL.md'), markdown.replace('local-skill', 'first'));
  await writeFile(path.join(source, 'second/SKILL.md'), markdown.replace('local-skill', 'second'));
  await truncate(path.join(source, 'first/large'), 17 * 1024 * 1024);
  await truncate(path.join(source, 'second/large'), 17 * 1024 * 1024);
  const response = await importPath(source);
  expect(response.status).toBe(413);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_IMPORT_TOO_LARGE' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('imports an archive root as one skill using its metadata name, preserving nested resources as part of that skill', async () => {
  const { home, storage, importPath } = await setup();
  const archivePath = path.join(home, 'unrelated-filename.zip');
  await writeFile(archivePath, await archive([
    { path: 'SKILL.md', contents: markdown },
    { path: 'nested/SKILL.md', contents: markdown.replace('local-skill', 'nested-skill') },
  ]));
  const response = await importPath(archivePath);
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ imported: [{ name: 'local-skill' }], skipped: [] });
  expect(existsSync(path.join(storage.path, 'skills/nested-skill'))).toBe(false);
  expect(await readFile(path.join(storage.path, 'skills/local-skill/nested/SKILL.md'), 'utf8')).toContain('nested-skill');
});

it('checks only first-level archive folders, skipping invalid, conflicting and deeper candidates while continuing later imports', async () => {
  const { home, storage, importPath } = await setup();
  const archivePath = path.join(home, 'collection.zip');
  new SkillsService(storage).create({ name: 'existing', description: 'Keep existing' });
  await writeFile(archivePath, await archive([
    { path: 'README.md', contents: 'Root files do not belong to any candidate' },
    { path: 'first/SKILL.md', contents: markdown.replace('local-skill', 'alpha') },
    { path: 'first/asset.bin', contents: Buffer.from([0, 255, 1]) },
    { path: 'invalid/SKILL.md', contents: '# Invalid metadata' },
    { path: 'missing/readme.md', contents: '# Not a skill' },
    { path: 'wrapper/deeper/SKILL.md', contents: markdown.replace('local-skill', 'too-deep') },
    { path: 'conflict/SKILL.md', contents: markdown.replace('local-skill', 'existing') },
    { path: 'duplicate/SKILL.md', contents: markdown.replace('local-skill', 'alpha') },
    { path: 'linked/SKILL.md', contents: markdown.replace('local-skill', 'linked') },
    { path: 'linked/link', contents: 'outside', isSymlink: true },
    { path: 'bad-path/SKILL.md', contents: markdown.replace('local-skill', 'bad-path') },
    { path: 'bad-path/invalid:name', contents: 'Invalid filename' },
    { path: 'empty', contents: null },
    { path: 'last/SKILL.md', contents: markdown.replace('local-skill', 'omega') },
  ]));
  const response = await importPath(archivePath);
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({
    imported: [{ name: 'alpha' }, { name: 'omega' }],
    skipped: [
      { source: 'invalid', code: 'SKILL_IMPORT_INVALID_METADATA' },
      { source: 'missing', code: 'SKILL_IMPORT_MISSING_SKILL_MD' },
      { source: 'wrapper', code: 'SKILL_IMPORT_MISSING_SKILL_MD' },
      { source: 'conflict', code: 'SKILL_NAME_CONFLICT' },
      { source: 'duplicate', code: 'SKILL_NAME_CONFLICT' },
      { source: 'linked', code: 'SKILL_IMPORT_UNSUPPORTED_ENTRIES' },
      { source: 'bad-path', code: 'SKILL_IMPORT_UNSUPPORTED_ENTRIES' },
      { source: 'empty', code: 'SKILL_IMPORT_MISSING_SKILL_MD' },
    ],
  });
  expect(new SkillsService(storage).list().map((skill) => skill.name)).toEqual(['alpha', 'existing', 'omega']);
  expect(new SkillsService(storage).get('existing').description).toBe('Keep existing');
  expect(await readFile(path.join(storage.path, 'skills/alpha/asset.bin'))).toEqual(Buffer.from([0, 255, 1]));
});

it('does not fall back to child discovery when the archive root SKILL.md is invalid', async () => {
  const { home, storage, importPath } = await setup();
  const archivePath = path.join(home, 'invalid-root.zip');
  await writeFile(archivePath, await archive([
    { path: 'SKILL.md', contents: '# Invalid' },
    { path: 'valid/SKILL.md', contents: markdown },
  ]));
  const response = await importPath(archivePath);
  expect(response.status).toBe(400);
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('returns skipped results when no first-level folder qualifies', async () => {
  const { home, storage, importPath } = await setup();
  const archivePath = path.join(home, 'none.zip');
  await writeFile(archivePath, await archive([
    { path: 'only/second/SKILL.md', contents: markdown },
    { path: 'empty', contents: null },
  ]));
  const response = await importPath(archivePath);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ imported: [], skipped: [{ source: 'only' }, { source: 'empty' }] });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

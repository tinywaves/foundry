import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, readlink, rename, rm, stat, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished, vi } from 'vitest';
import { parse } from 'yaml';

import { SkillsService } from '../src/features/skills/service';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';
import { AgentSkillLinks } from '../src/agents/skill-links';
import { AgentsService } from '../src/features/agents/service';
import { InstructionsService } from '../src/features/instructions/service';
import { replaceImportedData } from '../src/features/data-import/repository';

async function setup() {
  const home = await mkdtemp(path.join(os.tmpdir(), 'foundry-skills-'));
  const storage = openFoundryStorage(path.join(home, '.foundry'), home);
  onTestFinished(async () => {
    storage.close();
    await rm(home, { recursive: true, force: true });
  });
  return { home, storage };
}

it('creates metadata in skills/<name>/SKILL.md and reloads it through the API', async () => {
  const { storage, home } = await setup();
  const app = createApiApp(storage);
  const emptyResponse = await app.request('/api/skills');
  expect(await emptyResponse.json()).toEqual([]);
  const description = 'Use for reviews: "check code".\nPreserve metadata safely.\n---';
  const response = await app.request('/api/skills', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: ' hello ', description }),
  });
  expect(response.status).toBe(201);
  const skill = { name: 'hello', description, content: '' };
  expect(await response.json()).toEqual(skill);
  const filename = path.join(storage.path, 'skills', 'hello', 'SKILL.md');
  const markdown = await readFile(filename, 'utf8');
  const metadata = markdown.slice(4, markdown.lastIndexOf('\n---'));
  expect(parse(metadata)).toEqual({
    name: 'hello',
    description,
  });
  expect(markdown.endsWith('\n---\n')).toBe(true);
  expect(existsSync(path.join(storage.path, 'skills', 'SKILL.md'))).toBe(false);
  for (const directory of [path.join(storage.path, 'skills'), path.dirname(filename)]) {
    const directoryStat = await stat(directory);
    expect(directoryStat.mode & 0o777).toBe(0o700);
  }
  const fileStat = await stat(filename);
  expect(fileStat.mode & 0o777).toBe(0o600);
  const detailResponse = await app.request('/api/skills/hello');
  expect(await detailResponse.json()).toEqual({ ...skill, files: [{ path: 'SKILL.md', content: markdown }] });
  const listResponse = await app.request('/api/skills');
  expect(await listResponse.json()).toEqual([skill]);

  storage.close();
  const reopened = openFoundryStorage(path.join(home, '.foundry'), home);
  onTestFinished(() => {
    reopened.close();
  });
  expect(new SkillsService(reopened).get('hello')).toEqual(skill);
  await writeFile(filename, '---\nname: hello\ndescription: Changed externally\n---\n# Hello\n');
  expect(new SkillsService(reopened).get('hello')).toEqual({
    name: 'hello',
    description: 'Changed externally',
    content: '# Hello\n',
  });
});

it.each([
  { name: '知识库', expected: '知识库' },
  { name: 'café-wiki', expected: 'café-wiki' },
  { name: 'cafe\u{301}-wiki', expected: 'café-wiki' },
  { name: 'ｈｅｌｌｏ', expected: 'hello' },
  { name: '𐐨'.repeat(32) + 'a'.repeat(32), expected: '𐐨'.repeat(32) + 'a'.repeat(32) },
])('stores a Unicode skill using the reference name rules: $name', async ({ name, expected }) => {
  const { storage } = await setup();
  const app = createApiApp(storage);
  const response = await app.request('/api/skills', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, description: 'Unicode skill metadata' }),
  });
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ name: expected, description: 'Unicode skill metadata', content: '' });
  const detail = await app.request(`/api/skills/${encodeURIComponent(expected)}`);
  expect(detail.status).toBe(200);
  expect(await detail.json()).toMatchObject({ name: expected });
  const markdown = await readFile(path.join(storage.path, 'skills', expected, 'SKILL.md'), 'utf8');
  expect(markdown).toContain(`name: ${expected}`);
});

it.each([
  { name: '', description: 'Description' },
  { name: '../escape', description: 'Description' },
  { name: 'folder/name', description: 'Description' },
  { name: 'folder\\name', description: 'Description' },
  { name: 'Hello', description: 'Description' },
  { name: 'École', description: 'Description' },
  { name: 'hello_世界', description: 'Description' },
  { name: '𐐨'.repeat(65), description: 'Description' },
  { name: 'hello--world', description: 'Description' },
  { name: '-hello', description: 'Description' },
  { name: 'a'.repeat(65), description: 'Description' },
  { name: 'hello', description: ' ' },
  { name: 'hello', description: 'a'.repeat(1025) },
  { name: 'hello' },
])('rejects invalid metadata without creating skill files: %j', async (input) => {
  const { storage } = await setup();
  const app = createApiApp(storage);
  const response = await app.request('/api/skills', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'INVALID_SKILL_INPUT' } });
  expect(existsSync(path.join(storage.path, 'skills'))).toBe(false);
});

it('preserves existing skills and partially populated directories on a name conflict', async () => {
  const { storage } = await setup();
  const app = createApiApp(storage);
  const service = new SkillsService(storage);
  service.create({ name: 'hello', description: 'Original' });
  await mkdir(path.join(storage.path, 'skills', 'partial'));
  await writeFile(path.join(storage.path, 'skills', 'partial', 'keep.txt'), 'Keep me');
  for (const name of ['hello', 'partial']) {
    const response = await app.request('/api/skills', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, description: 'Replacement' }),
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: 'SKILL_NAME_CONFLICT' } });
  }
  expect(service.get('hello').description).toBe('Original');
  expect(await readFile(path.join(storage.path, 'skills', 'partial', 'keep.txt'), 'utf8')).toBe('Keep me');
  expect(service.list()).toHaveLength(1);
});

it('returns deliberate errors for malformed JSON and missing skills', async () => {
  const { storage } = await setup();
  const app = createApiApp(storage);
  const response = await app.request('/api/skills', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
  });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'INVALID_SKILL_INPUT' } });
  const missing = await app.request('/api/skills/missing');
  expect(missing.status).toBe(404);
  expect(await missing.json()).toMatchObject({ error: { code: 'SKILL_NOT_FOUND' } });
});

it('rolls back uncommitted skills and replays interrupted skill writes', async () => {
  const { storage } = await setup();
  const filename = path.join('skills', 'hello', 'SKILL.md');
  const markdown = '---\nname: hello\ndescription: Recovered\n---\n';
  expect(() => storage.transaction(() => {
    storage.putTextFile(filename, markdown);
    throw new Error('Abort');
  })).toThrow('Abort');
  expect(existsSync(path.join(storage.path, filename))).toBe(false);
  expect(() => storage.transaction(() => storage.putTextFile('skills/hello/../outside.md', markdown)))
    .toThrow('Invalid storage text filename');
  await writeFile(path.join(storage.path, '.transaction.json'), JSON.stringify({
    changes: [{ file: filename, text: markdown }],
  }));
  expect(new SkillsService(storage).get('hello')).toEqual({
    name: 'hello',
    description: 'Recovered',
    content: '',
  });
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(false);
});

it('edits and renames through the API while preserving body, extra metadata and resource files', async () => {
  const { storage, home } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  const source = path.join(storage.path, 'skills', 'test');
  const body = '\r\n# Body\r\n\r\n---\r\nKeep exact bytes.\r\n';
  await writeFile(path.join(source, 'SKILL.md'), `---\nname: test\ndescription: Original\nlicense: MIT\nmetadata:\n  author: User\n---\n${body}`);
  await mkdir(path.join(source, 'scripts'));
  await writeFile(path.join(source, 'scripts', 'run.sh'), '#!/bin/sh\necho test\n', { mode: 0o700 });
  const externalLink = path.join(home, 'distributed-test');
  await symlink(source, externalLink, 'dir');
  const app = createApiApp(storage);
  const description = await app.request('/api/skills/test', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'test', description: 'New description' }),
  });
  expect(description.status).toBe(200);
  expect(await description.json()).toEqual({ name: 'test', description: 'New description', content: body });
  expect(await readFile(path.join(externalLink, 'SKILL.md'), 'utf8')).toContain('description: New description');
  const response = await app.request('/api/skills/test', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: ' renamed ', description: ' Renamed description ' }),
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ name: 'renamed', description: 'Renamed description', content: body });
  const destination = path.join(storage.path, 'skills', 'renamed');
  expect(existsSync(source)).toBe(false);
  const markdown = await readFile(path.join(destination, 'SKILL.md'), 'utf8');
  expect(markdown).toContain('license: MIT');
  expect(markdown).toContain('author: User');
  expect(markdown.endsWith(body)).toBe(true);
  expect(await readFile(path.join(destination, 'scripts', 'run.sh'), 'utf8')).toBe('#!/bin/sh\necho test\n');
  const scriptStat = await stat(path.join(destination, 'scripts', 'run.sh'));
  expect(scriptStat.mode & 0o777).toBe(0o700);
  expect(await readlink(externalLink)).toBe(source);
  expect(existsSync(externalLink)).toBe(false);
  const externalEntry = await lstat(externalLink);
  expect(externalEntry.isSymbolicLink()).toBe(true);
  const old = await app.request('/api/skills/test');
  expect(old.status).toBe(404);
  const deletion = await app.request('/api/skills/renamed', { method: 'DELETE' });
  expect(deletion.status).toBe(204);
  expect(existsSync(destination)).toBe(false);
  expect(service.list()).toEqual([]);
  const deleted = await app.request('/api/skills/renamed', { method: 'DELETE' });
  expect(deleted.status).toBe(404);
});

it('rejects conflicting, malformed and missing edits without changing existing files', async () => {
  const { storage, home } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  service.create({ name: 'existing', description: 'Keep' });
  const occupied = path.join(storage.path, 'skills', 'broken-link');
  await symlink(path.join(home, 'missing'), occupied, 'dir');
  const app = createApiApp(storage);
  for (const name of ['existing', 'broken-link']) {
    const conflict = await app.request('/api/skills/test', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, description: 'New' }),
    });
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({ error: { code: 'SKILL_NAME_CONFLICT' } });
  }
  for (const body of ['{', JSON.stringify({ name: '../escape', description: 'New' }), JSON.stringify({ name: 'test', description: '' })]) {
    const invalid = await app.request('/api/skills/test', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body,
    });
    expect(invalid.status).toBe(400);
  }
  const missing = await app.request('/api/skills/missing', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'new', description: 'New' }),
  });
  expect(missing.status).toBe(404);
  expect(service.get('test').description).toBe('Original');
  expect(service.get('existing').description).toBe('Keep');
  const occupiedEntry = await lstat(occupied);
  expect(occupiedEntry.isSymbolicLink()).toBe(true);
});

it.each([false, true])('rolls back directory changes and recovers rename/deletion (already moved: %s)', async (alreadyMoved) => {
  const { storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  const source = path.join(storage.path, 'skills', 'test');
  const destination = path.join(storage.path, 'skills', 'renamed');
  await writeFile(path.join(source, 'asset.txt'), 'Keep');
  expect(() => storage.transaction(() => {
    service.update('test', { name: 'renamed', description: 'Updated' });
    throw new Error('Abort');
  })).toThrow('Abort');
  expect(service.get('test').description).toBe('Original');
  expect(existsSync(destination)).toBe(false);
  expect(() => storage.transaction(() => {
    service.delete('test');
    throw new Error('Abort');
  })).toThrow('Abort');
  expect(service.get('test').description).toBe('Original');
  const changes = [
    { file: 'skills/test', moveTo: 'skills/renamed' },
    { file: 'skills/renamed/SKILL.md', text: '---\nname: renamed\ndescription: Recovered\n---\n# Body\n' },
  ];
  const journal = path.join(storage.path, '.transaction.json');
  await writeFile(journal, JSON.stringify({ changes }));
  if (alreadyMoved) {
    // Simulate an interruption after the directory moved but before metadata wrote.
    await rename(source, destination);
  }
  expect(service.get('renamed')).toEqual({ name: 'renamed', description: 'Recovered', content: '# Body\n' });
  expect(await readFile(path.join(destination, 'asset.txt'), 'utf8')).toBe('Keep');
  await writeFile(journal, JSON.stringify({ changes: [{ file: 'skills/renamed', removeDirectory: true }] }));
  expect(service.list()).toEqual([]);
  expect(existsSync(destination)).toBe(false);
  expect(existsSync(journal)).toBe(false);
  // Replaying an already-applied deletion is harmless.
  await writeFile(journal, JSON.stringify({ changes: [{ file: 'skills/renamed', removeDirectory: true }] }));
  expect(service.list()).toEqual([]);
});

it('never edits or deletes another source through a symlink in the library', async () => {
  const { storage, home } = await setup();
  const outside = path.join(home, 'outside');
  await mkdir(outside);
  const original = '---\nname: linked\ndescription: External\n---\nKeep\n';
  await writeFile(path.join(outside, 'SKILL.md'), original);
  await mkdir(path.join(storage.path, 'skills'));
  await symlink(outside, path.join(storage.path, 'skills', 'linked'), 'dir');
  const service = new SkillsService(storage);
  expect(() => service.update('linked', { name: 'changed', description: 'New' })).toThrow('Skill source must be a directory');
  expect(() => service.delete('linked')).toThrow('Skill source must be a directory');
  expect(await readFile(path.join(outside, 'SKILL.md'), 'utf8')).toBe(original);
});

it('imports existing links once, refreshes only assigned agents, renames records and links, and cleans up on delete', async () => {
  const { storage, home } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  const source = path.join(storage.path, 'skills', 'test');
  const parents = ['.agents', '.claude'].map((directory) => path.join(home, directory, 'skills'));
  await mkdir(parents[0], { recursive: true });
  // Relative links and missing agent directories are both supported.
  await symlink(path.relative(parents[0], source), path.join(parents[0], 'test'), 'dir');
  expect(service.assignments().skills).toEqual([{ name: 'test', agentIds: ['chatgpt'] }]);
  service.setAssignment('test', 'claude-code', true);
  service.update('test', { name: 'test', description: 'Edited' });
  for (const parent of parents) {
    expect(await readlink(path.join(parent, 'test'))).toBe(source);
    expect(await readFile(path.join(parent, 'test', 'SKILL.md'), 'utf8')).toContain('description: Edited');
  }
  service.update('test', { name: 'renamed', description: 'Renamed' });
  const renamed = path.join(storage.path, 'skills', 'renamed');
  for (const parent of parents) {
    await expect(lstat(path.join(parent, 'test'))).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await readlink(path.join(parent, 'renamed'))).toBe(renamed);
    expect(await readFile(path.join(parent, 'renamed', 'SKILL.md'), 'utf8')).toContain('name: renamed');
  }
  service.delete('renamed');
  for (const parent of parents) {
    await expect(lstat(path.join(parent, 'renamed'))).rejects.toMatchObject({ code: 'ENOENT' });
  }
});

it.each(['directory', 'file', 'link'])('rejects an unrelated agent destination before saving (%s)', async (kind) => {
  const { storage, home } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  service.setAssignment('test', 'claude-code', true);
  const destination = path.join(home, '.claude', 'skills', 'renamed');
  await mkdir(path.dirname(destination), { recursive: true });
  if (kind === 'directory') {
    await mkdir(destination);
    await writeFile(path.join(destination, 'keep'), 'Keep');
  } else if (kind === 'file') {
    await writeFile(destination, 'Keep');
  } else {
    await symlink(path.join(home, 'unrelated'), destination, 'dir');
  }
  const response = await createApiApp(storage).request('/api/skills/test', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'renamed', description: 'Changed' }),
  });
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ error: { code: 'SKILL_LINK_CONFLICT' } });
  expect(service.get('test').description).toBe('Original');
  expect(storage.get('agents', 'claude-code')?.skills?.skillNames).toEqual(['test']);
  expect(existsSync(path.join(storage.path, 'skills', 'renamed'))).toBe(false);
  expect(existsSync(path.join(home, '.agents', 'skills', 'renamed'))).toBe(false);
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(false);
  if (kind === 'directory') {
    expect(await readFile(path.join(destination, 'keep'), 'utf8')).toBe('Keep');
  } else if (kind === 'file') {
    expect(await readFile(destination, 'utf8')).toBe('Keep');
  } else {
    expect(await readlink(destination)).toBe(path.join(home, 'unrelated'));
  }
});

it('preserves unrelated old names and only unlinks links to the deleted source', async () => {
  const { storage, home } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  service.setAssignment('test', 'chatgpt', true);
  service.setAssignment('test', 'claude-code', true);
  const agents = path.join(home, '.agents', 'skills');
  const claude = path.join(home, '.claude', 'skills');
  await rm(path.join(agents, 'test'));
  await rm(path.join(claude, 'test'));
  await mkdir(path.join(agents, 'test'), { recursive: true });
  await writeFile(path.join(agents, 'test', 'keep'), 'Unrelated');
  await mkdir(claude, { recursive: true });
  await symlink(path.join(home, 'unrelated'), path.join(claude, 'test'), 'dir');
  service.update('test', { name: 'renamed', description: 'New' });
  expect(await readFile(path.join(agents, 'test', 'keep'), 'utf8')).toBe('Unrelated');
  expect(await readlink(path.join(claude, 'test'))).toBe(path.join(home, 'unrelated'));
  // A user replacement after distribution belongs to the user.
  await rm(path.join(claude, 'renamed'));
  await symlink(path.join(home, 'replacement'), path.join(claude, 'renamed'), 'dir');
  service.delete('renamed');
  await expect(lstat(path.join(agents, 'renamed'))).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await readlink(path.join(claude, 'renamed'))).toBe(path.join(home, 'replacement'));
});

it('recovers link synchronization after source metadata and directory changes committed', async () => {
  const { storage, home } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  service.setAssignment('test', 'chatgpt', true);
  service.setAssignment('test', 'claude-code', true);
  service.update('test', { name: 'test', description: 'Linked' });
  const fail = vi.spyOn(AgentSkillLinks.prototype, 'apply').mockImplementation(() => {
    throw new Error('Temporary link failure');
  });
  try {
    expect(() => service.update('test', { name: 'renamed', description: 'Committed' })).toThrow('Temporary link failure');
  } finally {
    fail.mockRestore();
  }
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(true);
  storage.close();
  const reopened = openFoundryStorage(storage.path, home);
  onTestFinished(() => reopened.close());
  expect(new SkillsService(reopened).get('renamed').description).toBe('Committed');
  expect(reopened.get('agents', 'chatgpt')?.skills?.skillNames).toEqual(['renamed']);
  expect(reopened.get('agents', 'claude-code')?.skills?.skillNames).toEqual(['renamed']);
  for (const directory of ['.agents', '.claude']) {
    const parent = path.join(home, directory, 'skills');
    expect(await readlink(path.join(parent, 'renamed'))).toBe(path.join(storage.path, 'skills', 'renamed'));
    await expect(lstat(path.join(parent, 'test'))).rejects.toMatchObject({ code: 'ENOENT' });
  }
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(false);
});

it('recognizes source paths through a home-directory alias after renaming and deleting', async () => {
  const { storage, home } = await setup();
  const alias = path.join(home, 'home-alias');
  await symlink(home, alias, 'dir');
  const service = new SkillsService(storage);
  service.create({ name: 'test', description: 'Original' });
  const parent = path.join(home, '.agents', 'skills');
  await mkdir(parent, { recursive: true });
  await symlink(path.join(alias, '.foundry', 'skills', 'test'), path.join(parent, 'test'), 'dir');
  service.update('test', { name: 'renamed', description: 'Updated' });
  await expect(lstat(path.join(parent, 'test'))).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await readlink(path.join(parent, 'renamed'))).toBe(path.join(storage.path, 'skills', 'renamed'));
  service.delete('renamed');
  await expect(lstat(path.join(parent, 'renamed'))).rejects.toMatchObject({ code: 'ENOENT' });
});

it('persists individual assignments independently of external link removal', async () => {
  const { home, storage } = await setup();
  const app = createApiApp(storage);
  new SkillsService(storage).create({ name: 'assigned', description: 'Assignment test' });
  const source = path.join(storage.path, 'skills', 'assigned');
  const codex = path.join(home, '.agents', 'skills', 'assigned');
  const claude = path.join(home, '.claude', 'skills', 'assigned');
  const list = async () => {
    const response = await app.request('/api/skills/agents/assignments');
    return response.json();
  };
  const set = (agent: string, isAssigned: boolean) => app.request(`/api/skills/assigned/agents/${agent}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ assigned: isAssigned }),
  });
  expect(await list()).toMatchObject({
    agents: [expect.objectContaining({ id: 'chatgpt' }), expect.objectContaining({ id: 'claude-code' })],
    skills: [{ name: 'assigned', agentIds: [] }],
  });
  const assignedResponse = await set('chatgpt', true);
  expect(await assignedResponse.json()).toEqual({ name: 'assigned', agentIds: ['chatgpt'] });
  expect(await readlink(codex)).toBe(source);
  expect(existsSync(claude)).toBe(false);
  const repeatedResponse = await set('chatgpt', true);
  expect(repeatedResponse.status).toBe(200);
  const claudeResponse = await set('claude-code', true);
  expect(claudeResponse.status).toBe(200);
  const unassignedResponse = await set('chatgpt', false);
  expect(await unassignedResponse.json()).toEqual({ name: 'assigned', agentIds: ['claude-code'] });
  await expect(lstat(codex)).rejects.toMatchObject({ code: 'ENOENT' });
  expect(await readlink(claude)).toBe(source);
  await rm(claude);
  expect(await list()).toMatchObject({ skills: [{ name: 'assigned', agentIds: ['claude-code'] }] });
  expect(storage.get('agents', 'claude-code')?.skills?.skillNames).toEqual(['assigned']);
  await mkdir(codex);
  await writeFile(path.join(codex, 'keep'), 'Unrelated');
  const replacedResponse = await set('chatgpt', true);
  expect(replacedResponse.status).toBe(200);
  expect(await readlink(codex)).toBe(source);
  const removedResponse = await set('chatgpt', false);
  expect(removedResponse.status).toBe(200);
  await expect(lstat(codex)).rejects.toMatchObject({ code: 'ENOENT' });
  const unknownAgentResponse = await set('unknown-agent', true);
  expect(unknownAgentResponse.status).toBe(404);
  const missingSkillResponse = await app.request('/api/skills/missing/agents/chatgpt', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: '{"assigned":true}',
  });
  expect(missingSkillResponse.status).toBe(404);
  const invalidResponse = await app.request('/api/skills/assigned/agents/chatgpt', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: '{"assigned":"true"}',
  });
  expect(invalidResponse.status).toBe(400);
  // The static assignment endpoint does not shadow a valid skill name.
  new SkillsService(storage).create({ name: 'assignments', description: 'A valid skill name' });
  const skillResponse = await app.request('/api/skills/assignments');
  expect(await skillResponse.json()).toMatchObject({ name: 'assignments' });
});

it.each(['directory', 'file', 'link', 'dangling-link'])('assign replaces an occupied agent destination and updates only the selected record (%s)', async (kind) => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'replace', description: 'Replace destination' });
  service.create({ name: 'keep', description: 'Keep saved assignment' });
  service.setAssignment('keep', 'chatgpt', true);
  const instructions = storage.get('agents', 'chatgpt')?.instructions;
  const source = path.join(storage.path, 'skills', 'replace');
  const destination = path.join(home, '.agents', 'skills', 'replace');
  const outside = path.join(home, 'outside');
  await mkdir(outside);
  await writeFile(path.join(outside, 'keep'), 'Outside contents');
  if (kind === 'directory') {
    await mkdir(destination);
    await writeFile(path.join(destination, 'old'), 'Replace contents');
    await symlink(outside, path.join(destination, 'outside'), 'dir');
  } else if (kind === 'file') {
    await writeFile(destination, 'Old file');
  } else {
    await symlink(kind === 'link' ? outside : path.join(home, 'missing'), destination, 'dir');
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await createApiApp(storage).request('/api/skills/replace/agents/chatgpt', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: '{"assigned":true}',
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: 'replace', agentIds: ['chatgpt'] });
    expect(await readlink(destination)).toBe(source);
    expect(storage.get('agents', 'chatgpt')?.skills?.skillNames).toEqual(['keep', 'replace']);
    expect(storage.get('agents', 'chatgpt')?.instructions).toEqual(instructions);
  }
  expect(await readFile(path.join(outside, 'keep'), 'utf8')).toBe('Outside contents');
  expect(storage.get('agents', 'claude-code')).toBeUndefined();
  expect(existsSync(path.join(home, '.claude'))).toBe(false);
  expect(await readlink(path.join(home, '.agents', 'skills', 'keep'))).toBe(path.join(storage.path, 'skills', 'keep'));
});

it.each(['missing', 'other-link', 'dangling-link'])('unassign removes saved state and any same-name link, succeeding repeatedly (%s)', async (kind) => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'remove', description: 'Remove assignment' });
  service.create({ name: 'keep', description: 'Keep assignment' });
  service.setAssignment('keep', 'claude-code', true);
  service.setAssignment('remove', 'claude-code', true);
  const destination = path.join(home, '.claude', 'skills', 'remove');
  await rm(destination);
  const outside = path.join(home, 'outside');
  await mkdir(outside);
  await writeFile(path.join(outside, 'keep'), 'Keep outside');
  if (kind !== 'missing') {
    await symlink(kind === 'other-link' ? outside : path.join(home, 'missing'), destination, 'dir');
  }
  // Cleanup also works when the Skill source was removed outside Foundry.
  await rm(path.join(storage.path, 'skills', 'remove'), { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await createApiApp(storage).request('/api/skills/remove/agents/claude-code', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: '{"assigned":false}',
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: 'remove', agentIds: [] });
    expect(storage.get('agents', 'claude-code')?.skills?.skillNames).toEqual(['keep']);
    await expect(lstat(destination)).rejects.toMatchObject({ code: 'ENOENT' });
  }
  expect(await readFile(path.join(outside, 'keep'), 'utf8')).toBe('Keep outside');
  expect(await readlink(path.join(home, '.claude', 'skills', 'keep'))).toBe(path.join(storage.path, 'skills', 'keep'));
  expect(storage.get('agents', 'chatgpt')).toBeUndefined();
});

it('unassign succeeds without a record, source, or agent directory', async () => {
  const { home, storage } = await setup();
  expect(new SkillsService(storage).setAssignment('missing', 'chatgpt', false)).toEqual({ name: 'missing', agentIds: [] });
  expect(storage.get('agents', 'chatgpt')?.skills?.skillNames).toEqual([]);
  expect(existsSync(path.join(home, '.agents'))).toBe(false);
});

it.each(['file', 'directory'])('unassign leaves an ordinary %s intact while clearing the assignment', async (kind) => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'replace', description: 'Existing source' });
  service.setAssignment('replace', 'claude-code', true);
  const destination = path.join(home, '.claude', 'skills', 'replace');
  await rm(destination);
  if (kind === 'directory') {
    await mkdir(destination);
    await writeFile(path.join(destination, 'keep'), 'Keep ordinary entry');
  } else {
    await writeFile(destination, 'Keep ordinary entry');
  }
  service.setAssignment('replace', 'claude-code', false);
  expect(storage.get('agents', 'claude-code')?.skills?.skillNames).toEqual([]);
  expect(await readFile(kind === 'directory' ? path.join(destination, 'keep') : destination, 'utf8')).toBe('Keep ordinary entry');
});

it.each([true, false])('recovers a direct assignment and link operation together after interruption (assigned: %s)', async (isAssigned) => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'recover-assignment', description: 'Test' });
  const destination = path.join(home, '.claude', 'skills', 'recover-assignment');
  await mkdir(path.dirname(destination), { recursive: true });
  if (isAssigned) {
    await mkdir(destination);
    await writeFile(path.join(destination, 'old'), 'Replace on recovery');
  } else {
    service.setAssignment('recover-assignment', 'claude-code', true);
    await rm(destination);
    await symlink(path.join(home, 'missing'), destination, 'dir');
  }
  const apply = vi.spyOn(AgentSkillLinks.prototype, 'apply').mockImplementation(() => {
    throw new Error('Link temporarily unavailable');
  });
  try {
    expect(() => service.setAssignment('recover-assignment', 'claude-code', isAssigned)).toThrow('Link temporarily unavailable');
  } finally {
    apply.mockRestore();
  }
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(true);
  storage.close();
  const reopened = openFoundryStorage(storage.path, home);
  onTestFinished(() => reopened.close());
  expect(reopened.get('agents', 'claude-code')?.skills?.skillNames).toEqual(isAssigned ? ['recover-assignment'] : []);
  if (isAssigned) {
    expect(await readlink(destination)).toBe(path.join(storage.path, 'skills', 'recover-assignment'));
  } else {
    await expect(lstat(destination)).rejects.toMatchObject({ code: 'ENOENT' });
  }
  expect(reopened.get('agents', 'chatgpt')).toBeUndefined();
  expect(existsSync(path.join(home, '.agents'))).toBe(false);
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(false);
});

it('direct assignment updates only the saved record without discovering other external links', async () => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'selected', description: 'Requested assignment' });
  service.create({ name: 'external', description: 'Keep external link' });
  const parent = path.join(home, '.agents', 'skills');
  await mkdir(parent, { recursive: true });
  await symlink(path.join(storage.path, 'skills', 'external'), path.join(parent, 'external'), 'dir');
  service.setAssignment('selected', 'chatgpt', true);
  expect(storage.get('agents', 'chatgpt')?.skills?.skillNames).toEqual(['selected']);
  expect(await readlink(path.join(parent, 'external'))).toBe(path.join(storage.path, 'skills', 'external'));
  expect(storage.get('agents', 'claude-code')).toBeUndefined();
});

it('preserves the source when the agent skills directory aliases the library', async () => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'source', description: 'Keep source' });
  const parent = path.join(home, '.agents');
  await mkdir(parent);
  await symlink(path.join(storage.path, 'skills'), path.join(parent, 'skills'), 'dir');
  expect(() => service.setAssignment('source', 'chatgpt', true)).toThrow('An unrelated entry already exists');
  const source = await lstat(path.join(storage.path, 'skills', 'source'));
  expect(source.isDirectory()).toBe(true);
  expect(service.get('source').description).toBe('Keep source');
  expect(storage.get('agents', 'chatgpt')).toBeUndefined();
});

it('migrates hashed agent records and existing links while preserving instruction state', async () => {
  const { home, storage } = await setup();
  new SkillsService(storage).create({ name: 'legacy', description: 'Existing skill' });
  const instruction = new InstructionsService(storage).create({ name: 'Existing rule', content: '# Preserve this instruction\n' });
  const legacy = path.join(storage.path, 'agents', `${createHash('sha256').update('chatgpt').digest('hex')}.json`);
  const record = {
    id: 'chatgpt',
    instructions: { instructionIds: [instruction.id], enabled: true, createdAt: 123, updatedAt: 456 },
  };
  storage.close();
  await writeFile(legacy, JSON.stringify(record));
  const link = path.join(home, '.agents', 'skills', 'legacy');
  await mkdir(path.dirname(link), { recursive: true });
  await symlink(path.join(storage.path, 'skills', 'legacy'), link, 'dir');
  const reopened = openFoundryStorage(storage.path, home);
  onTestFinished(() => reopened.close());
  const service = new SkillsService(reopened);
  expect(existsSync(legacy)).toBe(false);
  expect(service.assignments().skills).toEqual([{ name: 'legacy', agentIds: ['chatgpt'] }]);
  const saved = JSON.parse(await readFile(path.join(storage.path, 'agents', 'chatgpt.json'), 'utf8'));
  expect(saved.instructions).toEqual(record.instructions);
  expect(new InstructionsService(reopened).get(instruction.id)).toEqual(instruction);
  expect(new AgentsService(reopened, undefined, home).list()).toContainEqual(expect.objectContaining({
    id: 'chatgpt',
    enabled: true,
    instructionIds: [instruction.id],
  }));
  expect(saved.skills).toMatchObject({ skillNames: ['legacy'], createdAt: expect.any(Number), updatedAt: expect.any(Number) });
  await rm(link);
  expect(service.assignments().skills).toEqual([{ name: 'legacy', agentIds: ['chatgpt'] }]);
  service.update('legacy', { name: 'renamed', description: 'Restore link' });
  expect(await readlink(path.join(home, '.agents', 'skills', 'renamed'))).toBe(path.join(storage.path, 'skills', 'renamed'));
  expect(reopened.get('agents', 'chatgpt')?.skills?.skillNames).toEqual(['renamed']);
  expect(existsSync(path.join(home, '.claude', 'skills', 'renamed'))).toBe(false);
});

it('keeps assignments across reopening and instruction writes, and does not relink deselected agents on edits', async () => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'saved', description: 'Test' });
  service.setAssignment('saved', 'chatgpt', true);
  service.setAssignment('saved', 'claude-code', true);
  service.setAssignment('saved', 'chatgpt', false);
  const instructions = new InstructionsService(storage);
  const instruction = instructions.create({ name: 'Rule', content: 'Keep assignment state' });
  new AgentsService(storage, instructions, home).updateInstructions('claude-code', [instruction.id]);
  expect(storage.get('agents', 'claude-code')?.skills?.skillNames).toEqual(['saved']);
  storage.close();
  const reopened = openFoundryStorage(storage.path, home);
  onTestFinished(() => reopened.close());
  const reloaded = new SkillsService(reopened);
  expect(reloaded.assignments().skills).toEqual([{ name: 'saved', agentIds: ['claude-code'] }]);
  reloaded.update('saved', { name: 'new-name', description: 'Updated' });
  expect(existsSync(path.join(home, '.agents', 'skills', 'new-name'))).toBe(false);
  expect(reopened.get('agents', 'chatgpt')?.skills?.skillNames).toEqual([]);
  expect(reopened.get('agents', 'claude-code')?.skills?.skillNames).toEqual(['new-name']);
  reloaded.delete('new-name');
  expect(reopened.get('agents', 'claude-code')?.skills?.skillNames).toEqual([]);
  expect(reopened.get('agents', 'claude-code')?.instructions.instructionIds).toEqual([instruction.id]);
});

it('preserves local skill assignments and links when importing instruction backups', async () => {
  const { home, storage } = await setup();
  const service = new SkillsService(storage);
  service.create({ name: 'local-only', description: 'Not backed up' });
  service.setAssignment('local-only', 'chatgpt', true);
  const exported = { settings: storage.readSettings(), instructions: [], agents: storage.all('agents').map(({ id, instructions }) => ({ id, instructions })) };
  expect(exported.agents.every((agent) => !('skills' in agent))).toBe(true);
  replaceImportedData(storage, { ...exported, agents: [] });
  expect(service.assignments().skills).toEqual([{ name: 'local-only', agentIds: ['chatgpt'] }]);
  replaceImportedData(storage, exported);
  expect(service.assignments().skills).toEqual([{ name: 'local-only', agentIds: ['chatgpt'] }]);
  expect(await readlink(path.join(home, '.agents', 'skills', 'local-only'))).toBe(path.join(storage.path, 'skills', 'local-only'));
});

it('recovers an interrupted migration to agent ID filenames', async () => {
  const { home, storage } = await setup();
  const legacy = path.join('agents', `${createHash('sha256').update('chatgpt').digest('hex')}.json`);
  const record = { id: 'chatgpt', instructions: { instructionIds: [], enabled: false, createdAt: 1, updatedAt: 2 } };
  storage.close();
  await writeFile(path.join(storage.path, legacy), JSON.stringify(record));
  await writeFile(path.join(storage.path, 'agents', 'chatgpt.json'), JSON.stringify(record));
  await writeFile(path.join(storage.path, '.transaction.json'), JSON.stringify({ changes: [
    { file: path.join('agents', 'chatgpt.json'), value: record },
    { file: legacy, value: null },
  ] }));
  const reopened = openFoundryStorage(storage.path, home);
  onTestFinished(() => reopened.close());
  expect(reopened.all('agents')).toEqual([record]);
  expect(existsSync(path.join(storage.path, legacy))).toBe(false);
  expect(existsSync(path.join(storage.path, '.transaction.json'))).toBe(false);
});

it('preserves both agent files when legacy and ID-named records conflict', async () => {
  const { home, storage } = await setup();
  storage.close();
  const legacy = path.join(storage.path, 'agents', `${createHash('sha256').update('chatgpt').digest('hex')}.json`);
  const current = path.join(storage.path, 'agents', 'chatgpt.json');
  const record = { id: 'chatgpt', instructions: { instructionIds: [], enabled: false, createdAt: 1, updatedAt: 2 } };
  const updated = { ...record, skills: { skillNames: [], createdAt: 3, updatedAt: 3 } };
  await writeFile(legacy, JSON.stringify(record));
  await writeFile(current, JSON.stringify(updated));
  expect(() => openFoundryStorage(storage.path, home)).toThrow('Conflicting legacy agent record: chatgpt');
  expect(JSON.parse(await readFile(legacy, 'utf8'))).toEqual(record);
  expect(JSON.parse(await readFile(current, 'utf8'))).toEqual(updated);
});

import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { parse } from 'yaml';

import { SkillsService } from '../src/features/skills/service';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';

async function setup() {
  const home = await mkdtemp(path.join(os.tmpdir(), 'foundry-skills-'));
  const storage = openFoundryStorage(path.join(home, '.foundry'));
  onTestFinished(async () => {
    storage.close();
    await rm(home, { recursive: true, force: true });
  });
  return { home, storage };
}

it('creates metadata in skill/<name>/SKILL.md and reloads it through the API', async () => {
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
  const filename = path.join(storage.path, 'skill', 'hello', 'SKILL.md');
  const markdown = await readFile(filename, 'utf8');
  const metadata = markdown.slice(4, markdown.lastIndexOf('\n---'));
  expect(parse(metadata)).toEqual({
    name: 'hello',
    description,
  });
  expect(markdown.endsWith('\n---\n')).toBe(true);
  expect(existsSync(path.join(storage.path, 'skill', 'SKILL.md'))).toBe(false);
  for (const directory of [path.join(storage.path, 'skill'), path.dirname(filename)]) {
    const directoryStat = await stat(directory);
    expect(directoryStat.mode & 0o777).toBe(0o700);
  }
  const fileStat = await stat(filename);
  expect(fileStat.mode & 0o777).toBe(0o600);
  const detailResponse = await app.request('/api/skills/hello');
  expect(await detailResponse.json()).toEqual(skill);
  const listResponse = await app.request('/api/skills');
  expect(await listResponse.json()).toEqual([skill]);

  storage.close();
  const reopened = openFoundryStorage(path.join(home, '.foundry'));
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
  const markdown = await readFile(path.join(storage.path, 'skill', expected, 'SKILL.md'), 'utf8');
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
  expect(existsSync(path.join(storage.path, 'skill'))).toBe(false);
});

it('preserves existing skills and partially populated directories on a name conflict', async () => {
  const { storage } = await setup();
  const app = createApiApp(storage);
  const service = new SkillsService(storage);
  service.create({ name: 'hello', description: 'Original' });
  await mkdir(path.join(storage.path, 'skill', 'partial'));
  await writeFile(path.join(storage.path, 'skill', 'partial', 'keep.txt'), 'Keep me');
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
  expect(await readFile(path.join(storage.path, 'skill', 'partial', 'keep.txt'), 'utf8')).toBe('Keep me');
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
  const filename = path.join('skill', 'hello', 'SKILL.md');
  const markdown = '---\nname: hello\ndescription: Recovered\n---\n';
  expect(() => storage.transaction(() => {
    storage.putTextFile(filename, markdown);
    throw new Error('Abort');
  })).toThrow('Abort');
  expect(existsSync(path.join(storage.path, filename))).toBe(false);
  expect(() => storage.transaction(() => storage.putTextFile('skill/hello/other.md', markdown)))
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

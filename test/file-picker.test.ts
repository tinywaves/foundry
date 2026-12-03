import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it, onTestFinished } from 'vitest';

import { FilePickerService } from '../src/features/file-picker/service';
import { FilePickerError } from '../src/features/file-picker/contracts';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';

async function setup(picker: FilePickerService) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'foundry-file-picker-'));
  const storage = openFoundryStorage(path.join(home, '.foundry'), home);
  onTestFinished(async () => {
    storage.close();
    await rm(home, { recursive: true, force: true });
  });
  const app = createApiApp(storage, { filePickerService: picker });
  const pick = (input: unknown) => app.request('/api/file-picker', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  return { home, storage, app, pick };
}

it('returns only the selected absolute path; a separate business request imports that source', async () => {
  let source = '';
  const picker = new FilePickerService((input) => {
    expect(input).toEqual({ kind: 'file-or-directory', title: 'Choose a skill', extensions: ['skill', 'zip'] });
    return Promise.resolve({ path: source });
  });
  const { home, storage, app, pick } = await setup(picker);
  source = path.join(home, 'picked-folder');
  await mkdir(source);
  const primary = path.join(source, 'SKILL.md');
  const markdown = '---\nname: selected\ndescription: Selected skill\n---\n# Original\n';
  await writeFile(primary, markdown);
  const response = await pick({ kind: 'file-or-directory', title: 'Choose a skill', extensions: ['skill', 'zip'] });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ path: source });
  const before = await app.request('/api/skills');
  expect(await before.json()).toEqual([]);
  const imported = await app.request('/api/skills/import/local', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ path: source }),
  });
  expect(imported.status).toBe(201);
  expect(await readFile(path.join(storage.path, 'skills/selected/SKILL.md'), 'utf8')).toBe(markdown);
});

it('treats cancelling as a successful empty selection', async () => {
  const { pick } = await setup(new FilePickerService(() => Promise.resolve({ path: null })));
  const response = await pick({ kind: 'directory' });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ path: null });
});

it.each([
  null,
  {},
  { kind: 'save' },
  { kind: 'file', title: 123 },
  { kind: 'file', title: 'bad\nscript' },
  { kind: 'file', extensions: ['zip; rm'] },
].map((input) => ({ input })))('rejects invalid options before opening any dialog (%#)', async ({ input }) => {
  const { pick } = await setup(new FilePickerService(() => Promise.reject(new Error('Must not open'))));
  const response = await pick(input);
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: { code: 'INVALID_FILE_PICKER_INPUT' } });
});

it('rejects concurrent pickers and allows another selection after the dialog closes', async () => {
  const selection = Promise.withResolvers<{ path: null }>();
  const picker = new FilePickerService(() => selection.promise);
  const { pick } = await setup(picker);
  const first = picker.pick({ kind: 'file' });
  const busy = await pick({ kind: 'directory' });
  expect(busy.status).toBe(409);
  expect(await busy.json()).toMatchObject({ error: { code: 'FILE_PICKER_BUSY' } });
  selection.resolve({ path: null });
  expect(await first).toEqual({ path: null });
  const next = picker.pick({ kind: 'directory' });
  selection.resolve({ path: null });
  expect(await next).toEqual({ path: null });
});

it('releases the picker after failure and reports platform errors with a JSON envelope', async () => {
  let attempts = 0;
  const picker = new FilePickerService(() => attempts++ === 0 ? Promise.reject(new FilePickerError('FILE_PICKER_UNAVAILABLE', 'No native picker', 503)) : Promise.resolve({ path: null }));
  const { pick } = await setup(picker);
  const failed = await pick({ kind: 'file' });
  expect(failed.status).toBe(503);
  expect(await failed.json()).toEqual({ error: { code: 'FILE_PICKER_UNAVAILABLE', message: 'No native picker' } });
  const next = await pick({ kind: 'file' });
  expect(next.status).toBe(200);
});

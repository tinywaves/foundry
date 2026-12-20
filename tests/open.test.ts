import { afterEach, expect, it, vi } from 'vitest';
import { createClient } from '../packages/client/src';
import { openPath } from '../packages/contracts/src';
import { serverLogFile } from '../packages/core/src';
import * as native from '../packages/core/src/infra/open-path';
import { openTestApp } from './fixture';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('opens paths resolved by the running server without publishing a change', async ({ onTestFinished }) => {
  const { app, core, options, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  core.subscribe(changed);
  const launch = vi.spyOn(native, 'openPath').mockResolvedValue();
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  const client = createClient(options.url);
  await expect(client.open('data-directory')).resolves.toEqual({ opened: 'data-directory' });
  await expect(client.open('server-log')).resolves.toEqual({ opened: 'server-log' });
  expect(launch.mock.calls).toEqual([[options.root, 'directory'], [serverLogFile(options.logs), 'file']]);
  launch.mockRejectedValueOnce(new Error('Private OS error'));
  await expect(client.open('server-log')).rejects.toMatchObject({
    code: 'OPEN_FAILED',
    message: 'Could not open the requested file or folder',
  });
  expect(changed).not.toHaveBeenCalled();
});

it('rejects foreign origins, browser form posts and unregistered targets before launching', async ({ onTestFinished }) => {
  const { app, close } = await openTestApp();
  onTestFinished(close);
  const launch = vi.spyOn(native, 'openPath').mockResolvedValue();
  const body = JSON.stringify({ target: 'data-directory' });
  const post = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body };
  const external = await app.request(openPath, { ...post, headers: { ...post.headers, Origin: 'https://example.com' } });
  expect(external.status).toBe(403);
  const read = await app.request(openPath);
  expect(read.status).toBe(404);
  const form = await app.request(openPath, { method: 'POST', body });
  expect(form.status).toBe(400);
  const malformed = await app.request(openPath, { ...post, body: '{' });
  expect(malformed.status).toBe(400);
  for (const input of [{}, { target: '../anything' }, { target: 'server-log', path: '/tmp/anything' }]) {
    const response = await app.request(openPath, { ...post, body: JSON.stringify(input) });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'INVALID_TARGET' } });
  }
  expect(launch).not.toHaveBeenCalled();
});

it('refuses to open a directory as the log file', async ({ onTestFinished }) => {
  const { options, close } = await openTestApp();
  onTestFinished(close);
  await expect(native.openPath(options.root, 'file')).rejects.toThrow('Unexpected target type');
});

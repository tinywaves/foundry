import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { webRoutes } from '../apps/server/src/routes/web';
import { colorTheme, serverLogLimit, serverPath } from '../packages/contracts/src';
import { serverLogFile } from '../packages/core/src';
import { openTestApp, temporaryDatabase } from './fixture';

it('serves the Web shell for direct page links and leaves missing assets as 404s', async ({ onTestFinished }) => {
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  writeFileSync(path.join(options.root, 'index.html'), '<title>Foundry</title>');
  const app = webRoutes(options.root);
  for (const url of ['/', '/agents/providers', '/library/sites', '/settings', '/settings/workspace/appearance']) {
    const response = await app.request(url);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('<title>Foundry</title>');
  }
  const missing = await app.request('/assets/missing.js');
  expect(missing.status).toBe(404);
});

it('reports the running server and limits both read-only routes to local requests', async ({ onTestFinished }) => {
  const { app, core, options, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  core.subscribe(changed);
  for (const route of ['info', 'logs']) {
    const path = `${serverPath}/${route}`;
    const external = await app.request(path, { headers: { origin: 'https://example.com' } });
    expect(external.status).toBe(403);
    const write = await app.request(path, { method: 'POST' });
    expect(write.status).toBe(404);
    const response = await app.request(path);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual(route === 'info'
      ? { url: options.url, dataDirectory: options.root }
      : []);
  }
  expect(changed).not.toHaveBeenCalled();
});

it('only returns recent complete, recognized events and strips private log fields', async ({ onTestFinished }) => {
  const { app, options, close } = await openTestApp();
  onTestFinished(close);
  mkdirSync(options.logs);
  const ready = { service: 'foundry', level: 30, time: 1, msg: 'Server ready' };
  const file = serverLogFile(options.logs);
  writeFileSync(file, [
    JSON.stringify(ready),
    'x'.repeat(70_000),
    JSON.stringify({ ...ready, time: 2, msg: 'Setting changed', key: colorTheme, value: 'dark' }),
    JSON.stringify({ ...ready, time: 3, level: 50, msg: 'Request failed', err: { stack: 'private' } }),
    'malformed',
    JSON.stringify({ ...ready, msg: 'private' }),
    JSON.stringify({ ...ready, key: 'private' }),
    JSON.stringify({ ...ready, service: 'other' }),
    JSON.stringify(ready),
  ].join('\n'));
  const response = await app.request(`${serverPath}/logs`);
  expect(await response.json()).toEqual([
    { time: 3, level: 'error', message: 'Request failed' },
    { time: 2, level: 'info', message: 'Setting changed', key: colorTheme },
  ]);
  writeFileSync(file, `${JSON.stringify(ready)}\n`.repeat(serverLogLimit + 1));
  const recent = await app.request(`${serverPath}/logs`);
  expect(await recent.json()).toHaveLength(serverLogLimit);
});

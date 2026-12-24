import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { webRoutes } from '../apps/server/src/routes/web';
import { settingsPath } from '../packages/contracts/src';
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

it('returns 404 for removed diagnostics and host file operations', async ({ onTestFinished }) => {
  const { app, close } = await openTestApp();
  onTestFinished(close);
  for (const [method, route] of [
    ['GET', 'ping'],
    ['GET', 'server/info'],
    ['GET', 'server/logs'],
    ['POST', 'open'],
    ['POST', 'file-picker'],
    ['POST', 'providers/icon'],
  ]) {
    const response = await app.request(`/api/v1/${route}`, { method });
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  }
});

it('restricts the API to local requests and prevents caching', async ({ onTestFinished }) => {
  const { app, close } = await openTestApp();
  onTestFinished(close);
  const external = await app.request(settingsPath, { headers: { origin: 'https://example.com' } });
  expect(external.status).toBe(403);
  const response = await app.request(settingsPath);
  expect(response.headers.get('cache-control')).toBe('no-store');
});

import { copyFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { webRoutes } from '../apps/server/src/routes/web';
import { colorTheme, serverIdentity, settingsPath } from '../packages/contracts/src';
import { openTestApp } from './fixture';

it.for(['development', 'production'] as const)('serves the latest theme on direct links in %s', async (mode, { onTestFinished }) => {
  const { app, core, options, close } = await openTestApp();
  onTestFinished(close);
  app.route('/', webRoutes({ root: options.root, mode }, core.settings));
  const apiOnly = await app.request('/', { method: 'HEAD' });
  expect(apiOnly.status).toBe(404);
  copyFileSync(new URL('../apps/web/index.html', import.meta.url), path.join(options.root, 'index.html'));
  const probe = await app.request('/', { method: 'HEAD' });
  expect(probe.status).toBe(200);
  expect(probe.headers.get('server')).toBe(serverIdentity);
  await core.settings.set({ key: colorTheme, value: 'dark' });
  const pages = ['/', '/index.html', '/agents/providers', '/library/sites', '/settings', '/settings/workspace/appearance?from=link'];
  for (const url of pages) {
    const response = await app.request(url);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const html = await response.text();
    expect(html).toContain('name="color-scheme" content="dark"');
    expect(html.includes('src="/@vite/client"')).toBe(mode === 'development');
  }
  await core.settings.set({ key: colorTheme, value: 'light' });
  const light = await app.request('/');
  expect(await light.text()).toContain('name="color-scheme" content="light"');
  core.settings.reset(colorTheme);
  const system = await app.request('/');
  expect(await system.text()).toContain('name="color-scheme" content="light dark"');
  const missing = await app.request('/assets/missing.js');
  expect(missing.status).toBe(404);
  writeFileSync(path.join(options.root, 'asset.js'), 'export default 1');
  const asset = await app.request('/asset.js');
  expect(asset.status).toBe(mode === 'production' ? 200 : 404);
  if (mode === 'production') {
    expect(await asset.text()).toBe('export default 1');
  }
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

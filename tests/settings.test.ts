import { expect, it, vi } from 'vitest';
import {
  betaUpdates,
  definitions,
  settingsPath,
  sitesModel,
  systemProxy,
  providerInput,
  toggleSidebarShortcut,
  colorTheme,
  monospaceFont,
  interfaceFont,
  language,
  timeZone,
  timeFormat,
  desktopEnabled,
  desktopSound,
  desktopPreview,
  desktopWhen,
  inAppEnabled,
  inAppDuration,
  inAppPosition,
} from '../packages/contracts/src';
import * as fonts from '../packages/core/src/infra/fonts';
import { openTestApp } from './fixture';

it('validates settings and publishes only committed changes', async ({ onTestFinished }) => {
  const { app, core, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  const unsubscribe = core.subscribe(changed);
  const defaults = await app.request(settingsPath);
  expect(await defaults.json()).toEqual([
    ...[colorTheme, interfaceFont, monospaceFont].map((key) => ({ key, value: 'system', updatedAt: null })),
    { key: inAppEnabled, value: 'on', updatedAt: null },
    { key: inAppPosition, value: 'top-center', updatedAt: null },
    { key: inAppDuration, value: '3', updatedAt: null },
    { key: desktopEnabled, value: 'off', updatedAt: null },
    { key: desktopWhen, value: 'unfocused', updatedAt: null },
    { key: desktopSound, value: 'off', updatedAt: null },
    { key: desktopPreview, value: 'on', updatedAt: null },
    { key: toggleSidebarShortcut, value: 'mod+b', updatedAt: null },
    { key: language, value: 'system', updatedAt: null },
    { key: timeZone, value: 'system', updatedAt: null },
    { key: timeFormat, value: 'YYYY-MM-DD HH:mm:ss', updatedAt: null },
    { key: betaUpdates, value: definitions[betaUpdates].defaultValue, updatedAt: null },
    { key: systemProxy, value: 'off', updatedAt: null },
    { key: sitesModel, value: 'none', updatedAt: null },
  ]);
  const url = `${settingsPath}/${colorTheme}`;
  const put = { method: 'PUT', body: JSON.stringify({ value: 'dark' }) };
  const external = await app.request(url, { ...put, headers: { origin: 'https://example.com' } });
  expect(external.status).toBe(403);
  const unknown = await app.request(`${settingsPath}/unknown`, put);
  expect(unknown.status).toBe(404);
  for (const body of ['{', '{}', '{"value":"serif"}', '{"value":"dark","extra":1}']) {
    const invalid = await app.request(url, { ...put, body });
    expect(invalid.status).toBe(400);
  }
  expect(changed).not.toHaveBeenCalled();
  const response = await app.request(url, put);
  const saved = await response.json();
  expect(saved).toEqual({ key: colorTheme, value: 'dark', updatedAt: expect.any(Number) });
  const duplicate = await app.request(url, put);
  expect(await duplicate.json()).toEqual(saved);
  const read = await app.request(url);
  expect(await read.json()).toEqual(saved);
  expect(changed).toHaveBeenCalledExactlyOnceWith({ type: 'settings.changed', key: colorTheme });
  const reset = await app.request(url, { method: 'DELETE' });
  expect(await reset.json()).toEqual({ key: colorTheme, value: 'system', updatedAt: null });
  await app.request(url, { method: 'DELETE' });
  expect(changed).toHaveBeenCalledTimes(2);
  unsubscribe();
  await app.request(url, put);
  expect(changed).toHaveBeenCalledTimes(2);
});

it('stores only supported language preferences and resets to system', async ({ onTestFinished }) => {
  const { app, core, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  core.subscribe(changed);
  const url = `${settingsPath}/${language}`;
  const put = (value: string) => app.request(url, { method: 'PUT', body: JSON.stringify({ value }) });
  for (const value of ['fr', 'zh-CN', 'en-US', '']) {
    const invalid = await put(value);
    expect(invalid.status).toBe(400);
  }
  expect(changed).not.toHaveBeenCalled();
  for (const value of ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko', 'system']) {
    const response = await put(value);
    const saved = await response.json();
    expect(saved).toEqual({ key: language, value, updatedAt: expect.any(Number) });
    const read = await app.request(url);
    expect(await read.json()).toEqual(saved);
  }
  await put('system');
  expect(changed).toHaveBeenCalledTimes(6);
  const reset = await app.request(url, { method: 'DELETE' });
  expect(await reset.json()).toEqual({ key: language, value: 'system', updatedAt: null });
  expect(changed).toHaveBeenCalledTimes(7);
  expect(changed).toHaveBeenLastCalledWith({ type: 'settings.changed', key: language });
});

it.for([
  { key: inAppPosition, value: 'bottom-center', invalid: 'center', fallback: 'top-center' },
  { key: timeZone, value: 'Asia/Singapore', invalid: 'Europe/Paris', fallback: 'system' },
  { key: timeFormat, value: 'MM/DD/YYYY hh:mm:ss A', invalid: 'HH:mm', fallback: 'YYYY-MM-DD HH:mm:ss' },
  { key: systemProxy, value: 'on', invalid: 'true', fallback: 'off' },
  {
    key: betaUpdates,
    value: definitions[betaUpdates].defaultValue === 'on' ? 'off' : 'on',
    invalid: 'true',
    fallback: definitions[betaUpdates].defaultValue,
  },
])('validates, saves and resets $key', async ({ key, value, invalid, fallback }, { onTestFinished }) => {
  const { app, core, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  core.subscribe(changed);
  const url = `${settingsPath}/${key}`;
  const put = (next: string) => app.request(url, { method: 'PUT', body: JSON.stringify({ value: next }) });
  const rejected = await put(invalid);
  expect(rejected.status).toBe(400);
  expect(changed).not.toHaveBeenCalled();
  const response = await put(value);
  const saved = await response.json();
  expect(saved).toEqual({ key, value, updatedAt: expect.any(Number) });
  const read = await app.request(url);
  expect(await read.json()).toEqual(saved);
  await put(value);
  expect(changed).toHaveBeenCalledExactlyOnceWith({ type: 'settings.changed', key });
  const reset = await app.request(url, { method: 'DELETE' });
  expect(await reset.json()).toEqual({ key, value: fallback, updatedAt: null });
  expect(changed).toHaveBeenCalledTimes(2);
});

it('uses the same installed families for both fonts and accepts system without discovery', async ({ onTestFinished }) => {
  const families = ['Example Sans', 'Example Mono'];
  const discovery = vi.spyOn(fonts, 'listFonts').mockResolvedValue(families);
  onTestFinished(() => discovery.mockRestore());
  const { app, core, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  core.subscribe(changed);
  const list = await app.request(`${settingsPath}/fonts`);
  expect(await list.json()).toEqual(families);
  const put = (key: string, value: string) => app.request(`${settingsPath}/${key}`, {
    method: 'PUT',
    body: JSON.stringify({ value }),
  });
  for (const key of [interfaceFont, monospaceFont] as const) {
    const missing = await put(key, 'Missing');
    expect(missing.status).toBe(400);
    expect(core.settings.get(key).value).toBe('system');
    for (const value of families) {
      const saved = await put(key, value);
      expect(await saved.json()).toMatchObject({ key, value });
    }
  }
  expect(changed).toHaveBeenCalledTimes(4);
  discovery.mockRejectedValue(new Error('Unavailable'));
  const failed = await app.request(`${settingsPath}/fonts`);
  expect(failed.status).toBe(500);
  const system = await put(interfaceFont, 'system');
  expect(await system.json()).toMatchObject({ value: 'system' });
  expect(core.settings.reset(monospaceFont)).toMatchObject({ value: 'system', updatedAt: null });
});

it('validates sidebar shortcuts and publishes changes for disable and reset', async ({ onTestFinished }) => {
  const { app, core, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  core.subscribe(changed);
  const key = toggleSidebarShortcut;
  const url = `${settingsPath}/${key}`;
  const put = (value: string) => app.request(url, { method: 'PUT', body: JSON.stringify({ value }) });
  for (const value of ['b', 'ctrl+b', 'mod+', 'mod+w', 'mod+shift+t', 'mod+shift+shift+b', 'mod+b+c']) {
    const response = await put(value);
    expect(response.status).toBe(400);
  }
  expect(changed).not.toHaveBeenCalled();
  for (const value of ['mod+shift+b', 'mod+alt+shift+k', 'off']) {
    const response = await put(value);
    expect(await response.json()).toMatchObject({ key, value });
    expect(core.settings.get(key).value).toBe(value);
  }
  const reset = await app.request(url, { method: 'DELETE' });
  expect(await reset.json()).toEqual({ key, value: 'mod+b', updatedAt: null });
  expect(changed).toHaveBeenCalledTimes(4);
  expect(changed).toHaveBeenLastCalledWith({ type: 'settings.changed', key });
});

it('validates the Sites model and releases its provider on reset', async ({ onTestFinished }) => {
  const { app, core, close } = await openTestApp();
  onTestFinished(close);
  const { id } = core.providers.create(providerInput.parse({
    name: 'Local',
    protocol: 'ollama',
    baseUrl: 'http://localhost:11434',
    models: [{ modelId: 'demo:latest' }],
  }));
  const url = `${settingsPath}/${sitesModel}`;
  const put = (value: string) => app.request(url, { method: 'PUT', body: JSON.stringify({ value }) });
  const remote = vi.fn(() => Promise.resolve(Response.json({ models: [{ model: 'remote' }] })));
  vi.stubGlobal('fetch', remote);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const changed = vi.fn();
  core.subscribe(changed);
  for (const value of ['demo', 'unknown:demo', id, `${id}:`, `${id}: demo`, `${id} demo`]) {
    await expect(put(value)).resolves.toMatchObject({ status: 400 });
  }
  expect(changed).not.toHaveBeenCalled();
  const value = `${id}:demo:latest`;
  const saved = await put(value);
  expect(await saved.json()).toMatchObject({ value });
  await put(value);
  expect(remote).not.toHaveBeenCalled();
  expect(changed).toHaveBeenCalledExactlyOnceWith({ type: 'settings.changed', key: sitesModel });
  await expect(put(`${id}:missing`)).resolves.toMatchObject({ status: 400 });
  await core.providers.models(id);
  remote.mockClear();
  await expect(put(`${id}:remote`)).resolves.toMatchObject({ status: 200 });
  expect(remote).not.toHaveBeenCalled();
  expect(core.providers.list()[0].inUse).toBe(true);
  const reset = await app.request(url, { method: 'DELETE' });
  expect(await reset.json()).toEqual({ key: sitesModel, value: 'none', updatedAt: null });
  expect(core.providers.list()[0].inUse).toBe(false);
  core.providers.setEnabled(id, false);
  await expect(put(value)).resolves.toMatchObject({ status: 400 });
  core.providers.delete(id);
  await expect(put(value)).resolves.toMatchObject({ status: 400 });
  expect(core.settings.get(sitesModel).value).toBe('none');
});

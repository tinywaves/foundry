import { expect, it, vi } from 'vitest';
import { settingsPath, colorTheme, monoFont, interfaceFont } from '../packages/contracts/src';
import { openTestApp } from './fixture';

it('validates settings and publishes only committed changes', async ({ onTestFinished }) => {
  const { app, core, close } = await openTestApp();
  onTestFinished(close);
  const changed = vi.fn();
  const unsubscribe = core.subscribe(changed);
  const defaults = await app.request(settingsPath);
  expect(await defaults.json()).toEqual([colorTheme, interfaceFont, monoFont].map((key) => ({ key, value: 'system', updatedAt: null })));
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

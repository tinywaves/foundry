import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { createClient } from '../packages/client/src';
import { iconLimit, providerInput, providersPath, sitesModel } from '../packages/contracts/src';
import { createCore } from '../packages/core/src';
import * as native from '../packages/core/src/infra/pick-path';
import { openTestApp, temporaryDatabase } from './fixture';

const base = { name: 'Gateway', protocol: 'openai-chat', baseUrl: 'https://example.com/v1' } as const;
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/></svg>';

function svgIcon(source: string) {
  return `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('shares one picker, handles cancellation and stores only the selected image data', async () => {
  const { app, options, close } = await openTestApp();
  onTestFinished(close);
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  const client = createClient(options.url);
  const pending = Promise.withResolvers<string | null>();
  const pick = vi.spyOn(native, 'pickPath').mockReturnValueOnce(pending.promise);
  const first = client.pick({ kind: 'directory' });
  await vi.waitFor(() => expect(pick).toHaveBeenCalledOnce());
  await expect(client.providers.pickIcon()).rejects.toMatchObject({ code: 'FILE_PICKER_BUSY' });
  pending.resolve(null);
  expect(await first).toEqual({ path: null });
  const source = path.join(options.root, 'icon image.png');
  writeFileSync(source, Buffer.from(png, 'base64'));
  pick.mockResolvedValue(source);
  const { icon } = await client.providers.pickIcon('Choose icon');
  expect(icon).toBe(`data:image/png;base64,${png}`);
  const created = await client.providers.create({ ...base, icon });
  writeFileSync(source, 'invalid');
  expect(await client.providers.get(created.id)).toMatchObject({ icon });
  await expect(client.providers.pickIcon()).rejects.toMatchObject({ code: 'INVALID_ICON' });
  pick.mockRejectedValueOnce(new Error('Private path'));
  await expect(client.pick({ kind: 'file' })).rejects.toMatchObject({ code: 'FILE_PICKER_FAILED' });
  pick.mockResolvedValueOnce(null);
  expect(await client.providers.pickIcon()).toEqual({ icon: null });
  const response = await app.request(`${providersPath}/icon`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: source }),
  });
  expect(response.status).toBe(400);
});

it('picks and saves a full-size SVG without changing its bytes', async () => {
  const { app, options, close } = await openTestApp();
  onTestFinished(close);
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  const client = createClient(options.url).providers;
  const file = path.join(options.root, 'logo.svg');
  const source = `\u{FEFF}<?xml version="1.0" encoding="UTF-8"?>\n<!-- Logo -->\n<!DOCTYPE svg>\n${svg}`;
  const full = source + ' '.repeat(iconLimit - Buffer.byteLength(source));
  writeFileSync(file, full);
  const pick = vi.spyOn(native, 'pickPath').mockResolvedValue(file);
  const { icon } = await client.pickIcon();
  expect(pick).toHaveBeenCalledWith(expect.objectContaining({ extensions: expect.arrayContaining(['svg']) }));
  expect(icon).toBe(svgIcon(full));
  const { id } = await client.create({ ...base, icon });
  writeFileSync(file, `${full} `);
  await expect(client.pickIcon()).rejects.toMatchObject({ code: 'INVALID_ICON' });
  await expect(client.update(id, { ...base, icon: svgIcon(`${full} `) })).rejects.toMatchObject({ code: 'INVALID_ICON' });
  expect(await client.get(id)).toMatchObject({ icon });
  expect(await client.update(id, { ...base, icon: null })).toMatchObject({ icon: null });
});

it('rejects disguised SVGs and mismatched image types before publishing changes', async () => {
  const { app, options, core, close } = await openTestApp();
  onTestFinished(close);
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  const client = createClient(options.url).providers;
  const changed = vi.fn();
  core.subscribe(changed);
  const file = path.join(options.root, 'invalid.svg');
  writeFileSync(file, `<html>${svg}</html>`);
  vi.spyOn(native, 'pickPath').mockResolvedValue(file);
  await expect(client.pickIcon()).rejects.toMatchObject({ code: 'INVALID_ICON' });
  for (const icon of [
    svgIcon(`<html>${svg}</html>`),
    svgIcon('<svg viewBox="0 0 16 16"></svg>'),
    svgIcon('<svg xmlns="http://www.w3.org/2000/svg">'),
    svgIcon(svg).replace('svg+xml', 'png'),
    `data:image/svg+xml;base64,${png}`,
  ]) {
    await expect(client.create({ ...base, icon })).rejects.toMatchObject({ code: 'INVALID_ICON' });
  }
  expect(changed).not.toHaveBeenCalled();
});

it('returns the key only on detail reads and publishes committed changes only', async () => {
  const { app, options, core, close } = await openTestApp();
  onTestFinished(close);
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  const client = createClient(options.url).providers;
  const changed = vi.fn();
  core.subscribe(changed);
  for (const invalid of [
    { name: ' ' },
    { baseUrl: 'invalid' },
    { baseUrl: 'https://a:b@example.com' },
    { models: [{ modelId: 'x' }, { modelId: ' x ' }] },
    { models: [{ modelId: '' }] },
    { headers: [{ name: 'Test', value: 'a' }] },
    { icon: 'file:///secret' },
  ]) {
    await expect(client.create({ ...base, ...invalid })).rejects.toMatchObject({ code: 'INVALID_PROVIDER' });
  }
  expect(changed).not.toHaveBeenCalled();
  const created = await client.create({
    ...base,
    icon: svgIcon(svg),
    apiKey: 'private-key',
    models: [{ modelId: ' shared ', name: ' ' }],
  });
  const { id } = created;
  expect(created.models).toEqual([{ modelId: 'shared', name: 'shared' }]);
  expect(changed).toHaveBeenCalledExactlyOnceWith({ type: 'providers.changed', id });
  const summary = { ...base, id, icon: svgIcon(svg), enabled: true, customModelCount: 1, inUse: false };
  expect(await client.list()).toEqual([summary]);
  const list = await app.request(providersPath);
  expect(await list.json()).toEqual([summary]);
  expect(created).not.toHaveProperty('apiKey');
  expect(await client.get(id)).toEqual({ ...created, apiKey: 'private-key' });
  const detail = await app.request(`${providersPath}/${id}`);
  expect(detail.headers.get('cache-control')).toBe('no-store');
  await expect(client.update(id, { ...base, baseUrl: 'https://another.example' }))
    .rejects
    .toMatchObject({ code: 'REENTER_CREDENTIALS' });
  const updated = await client.update(id, { ...base, protocol: 'anthropic' });
  expect(updated).toMatchObject({ id, protocol: 'anthropic', hasApiKey: true });
  expect(updated).not.toHaveProperty('apiKey');
  expect(await client.get(id)).toMatchObject({ apiKey: 'private-key' });
  expect(changed).toHaveBeenCalledTimes(2);
  expect(await client.update(id, { ...base, apiKey: null, enabled: false })).toMatchObject({ hasApiKey: false });
  expect(await client.get(id)).toMatchObject({ apiKey: null });
  expect(await client.list()).toEqual([{ ...base, id, icon: null, enabled: false, customModelCount: 0, inUse: false }]);
  await expect(client.models(id)).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });
});

it('protects the provider selected for Sites until the selection changes or is cleared', async () => {
  const { app, options, core, close } = await openTestApp();
  onTestFinished(close);
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  const { providers, settings } = createClient(options.url);
  const input = { ...base, models: [{ modelId: 'demo:latest' }] };
  const { id } = await providers.create(input);
  const other = await providers.create({ ...input, name: 'Other' });
  const select = (providerId: string) => settings.set({ key: sitesModel, value: `${providerId}:demo:latest` });
  async function usage() {
    const rows = await providers.list();
    return rows.filter((row) => row.inUse).map((row) => row.id);
  }
  await select(id);
  expect(await usage()).toEqual([id]);
  const changed = vi.fn();
  core.subscribe(changed);
  const conflict = { code: 'PROVIDER_IN_USE', message: 'This provider is in use.' };
  await expect(providers.setEnabled(id, false)).rejects.toMatchObject(conflict);
  await expect(providers.update(id, { ...input, enabled: false })).rejects.toMatchObject(conflict);
  const response = await app.request(`${providersPath}/${id}`, { method: 'DELETE' });
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ error: conflict });
  expect(changed).not.toHaveBeenCalled();
  expect(await providers.get(id)).toMatchObject({ enabled: true });
  await providers.update(id, { ...input, name: 'Renamed' });
  expect(await usage()).toEqual([id]);
  await select(other.id);
  expect(await usage()).toEqual([other.id]);
  await providers.setEnabled(id, false);
  await providers.delete(id);
  await settings.set({ key: sitesModel, value: 'none' });
  expect(await usage()).toEqual([]);
  await select(other.id);
  await settings.reset(sitesModel);
  expect(await usage()).toEqual([]);
  await providers.delete(other.id);
});

it('updates only the enabled flag and hides a deleted provider from every operation', async () => {
  const { app, options, core, close } = await openTestApp();
  onTestFinished(close);
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  const client = createClient(options.url).providers;
  const created = await client.create({
    ...base,
    apiKey: 'private-key',
    icon: svgIcon(svg),
    models: [{ modelId: 'custom' }],
  });
  const { id } = created;
  const url = `${providersPath}/${id}`;
  const changed = vi.fn();
  core.subscribe(changed);
  for (const input of [{}, { enabled: 'false' }, { enabled: false, name: 'New' }, { enabled: true, apiKey: null }]) {
    const invalid = await app.request(`${url}/enabled`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    expect(invalid.status).toBe(400);
  }
  expect(await client.setEnabled(id, true)).toEqual({ id, enabled: true });
  expect(changed).not.toHaveBeenCalled();
  expect(await client.setEnabled(id, false)).toEqual({ id, enabled: false });
  expect(changed).toHaveBeenCalledExactlyOnceWith({ type: 'providers.changed', id });
  expect(await client.get(id)).toEqual({ ...created, apiKey: 'private-key', updatedAt: expect.any(Number), enabled: false });
  await expect(client.models(id)).rejects.toMatchObject({ code: 'PROVIDER_DISABLED' });
  expect(await client.delete(id)).toEqual({ id });
  expect(changed).toHaveBeenCalledTimes(2);
  expect(changed).toHaveBeenLastCalledWith({ type: 'providers.changed', id });
  expect(await client.list()).toEqual([]);
  const deleted = await app.request(url);
  expect(deleted.status).toBe(404);
  const missing = { code: 'PROVIDER_NOT_FOUND' };
  await expect(client.get(id)).rejects.toMatchObject(missing);
  await expect(client.models(id)).rejects.toMatchObject(missing);
  await expect(client.previewModels({ protocol: base.protocol, baseUrl: base.baseUrl, providerId: id })).rejects.toMatchObject(missing);
  await expect(client.setEnabled(id, true)).rejects.toMatchObject(missing);
  await expect(client.update(id, base)).rejects.toMatchObject(missing);
  await expect(client.delete(id)).rejects.toMatchObject(missing);
  expect(changed).toHaveBeenCalledTimes(2);
});

it('previews draft connections without saving or forwarding stored keys to other origins', async () => {
  const { app, options, core, close } = await openTestApp();
  onTestFinished(close);
  const remote = vi.fn((_url: URL, _init: RequestInit) => Promise.resolve(Response.json({
    data: [{ id: 'one', name: 'Remote' }, { id: 'one' }],
  })));
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => (
    url.origin === options.url ? app.request(url.href, init) : remote(url, init)
  ));
  const client = createClient(options.url).providers;
  const changed = vi.fn();
  core.subscribe(changed);
  const draft = { protocol: base.protocol, baseUrl: base.baseUrl };
  await expect(client.previewModels({ ...draft, baseUrl: 'invalid' })).rejects.toMatchObject({ code: 'INVALID_PROVIDER' });
  expect(remote).not.toHaveBeenCalled();
  const result = { models: [{ modelId: 'one', name: 'Remote' }], remoteAvailable: true };
  expect(await client.previewModels({ ...draft, apiKey: 'typed' })).toEqual(result);
  expect(new Headers(remote.mock.calls[0][1].headers).get('authorization')).toBe('Bearer typed');
  expect(await client.list()).toEqual([]);
  expect(changed).not.toHaveBeenCalled();

  const saved = await client.create({ ...base, apiKey: 'saved', models: [{ modelId: 'local' }] });
  const edit = { ...draft, providerId: saved.id, protocol: 'anthropic' as const };
  expect(await client.previewModels(edit)).toEqual(result);
  expect(new Headers(remote.mock.calls[1][1].headers).get('x-api-key')).toBe('saved');
  const other = { ...edit, baseUrl: 'https://other.example' };
  await expect(client.previewModels(other)).rejects.toMatchObject({ code: 'REENTER_CREDENTIALS' });
  expect(remote).toHaveBeenCalledTimes(2);
  expect(await client.previewModels({ ...other, apiKey: null })).toEqual(result);
  expect(new Headers(remote.mock.calls[2][1].headers).has('x-api-key')).toBe(false);
  remote.mockRejectedValueOnce(new Error('Offline'));
  expect(await client.previewModels(edit)).toEqual({ models: [], remoteAvailable: false });
  expect(await client.get(saved.id)).toEqual({ ...saved, apiKey: 'saved' });
  expect(changed).toHaveBeenCalledOnce();
});

it('keeps custom models across restarts and discovers remote models on every request', async () => {
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  const first = await createCore(options);
  const input = providerInput.parse({
    ...base,
    models: [{ modelId: 'one', name: 'Custom' }],
    apiKey: 'private-secret',
  });
  const { id } = first.providers.create(input);
  first.close();
  expect(readFileSync(options.database).includes('private-')).toBe(false);
  const core = await createCore(options);
  onTestFinished(() => {
    core.close();
  });
  expect(core.providers.get(id).apiKey).toBe(input.apiKey);
  const remote = vi.fn((url: URL, init: RequestInit) => {
    expect(url.href).toBe('https://example.com/v1/models');
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer private-secret');
    return Promise.resolve(Response.json({ data: [{ id: 'one' }, { id: 'two' }] }));
  });
  vi.stubGlobal('fetch', remote);
  expect(await core.providers.models(id)).toEqual({
    models: [...input.models, { modelId: 'two', name: 'two' }],
    remoteAvailable: true,
  });
  remote.mockResolvedValueOnce(new Response(null, { status: 401 }));
  expect(await core.providers.models(id)).toEqual({ models: input.models, remoteAvailable: false });
  expect(core.providers.get(id).models).toEqual(input.models);
  expect(remote).toHaveBeenCalledTimes(2);
});

it.each([
  { protocol: 'google', body: { models: [{ name: 'models/one', displayName: 'One' }] }, header: 'x-goog-api-key' },
  { protocol: 'anthropic', body: { data: [{ id: 'one', display_name: 'One' }] }, header: 'x-api-key' },
  { protocol: 'ollama', body: { models: [{ model: 'one', name: 'One' }] }, header: 'authorization' },
  { protocol: 'openai-responses', body: { data: [{ id: 'one' }] }, header: 'authorization' },
])('uses the $protocol model list format', async ({ protocol, body, header }) => {
  const { core, close } = await openTestApp();
  onTestFinished(close);
  const { id } = core.providers.create(providerInput.parse({ ...base, protocol, apiKey: 'test-token' }));
  const remote = vi.fn((_url: URL, _init: RequestInit) => Promise.resolve(Response.json(body)));
  vi.stubGlobal('fetch', remote);
  expect(await core.providers.models(id)).toMatchObject({ remoteAvailable: true, models: [{ modelId: 'one' }] });
  const [url, init] = remote.mock.calls[0];
  expect(url.pathname).toBe(protocol === 'ollama' ? '/v1/api/tags' : '/v1/models');
  expect(new Headers(init.headers).get(header)).toContain('test-token');
});

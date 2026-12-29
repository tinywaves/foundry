import { Buffer } from 'node:buffer';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { createClient } from '../packages/client/src';
import { backupPath, colorTheme, providerInput, sitesModel, systemProxy } from '../packages/contracts/src';
import { openTestApp } from './fixture';

const password = 'test backup passphrase';
const input = providerInput.parse({
  name: 'Local Studio',
  baseUrl: 'https://example.com/v1',
  protocol: 'openai-chat',
  models: [{ modelId: 'custom', name: 'Custom model' }],
  icon: `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64')}`,
  apiKey: 'test-provider-key',
});

afterEach(() => vi.unstubAllGlobals());

async function setup() {
  const { app, options, core, close } = await openTestApp();
  onTestFinished(close);
  vi.stubGlobal('fetch', (url: URL, init: RequestInit) => app.request(url.href, init));
  return { app, core, options, client: createClient(options.url), key: path.join(path.dirname(options.database), 'providers.key') };
}

it('moves whole providers and saved settings to a fresh home without device keys', async () => {
  const source = await setup();
  const { id } = await source.core.providers.create(input);
  const removed = await source.core.providers.create(input);
  await source.core.providers.delete(removed.id);
  const model = await source.core.settings.set({ key: sitesModel, value: `${id}:custom` });
  await source.core.settings.set({ key: colorTheme, value: 'dark' });
  await source.core.settings.reset(colorTheme);
  await source.core.settings.set({ key: systemProxy, value: 'off' });
  const summary = { providers: 1, settings: 2 };
  expect(await source.client.backup.summary()).toEqual(summary);
  const backup = await source.client.backup.create(password);
  expect(backup.summary).toEqual(summary);
  const { archive } = backup;
  for (const secret of [password, input.apiKey!, input.name, id]) {
    expect(archive).not.toContain(secret);
  }
  const target = await setup();
  const changed = vi.fn();
  target.core.subscribe(changed);
  const preview = await target.client.backup.inspect({ password, archive });
  expect(preview).toMatchObject({
    current: { providers: 0, settings: 0 },
    createdAt: backup.createdAt,
    appVersion: backup.appVersion,
    summary,
    removedProviders: [],
  });
  expect(JSON.stringify(preview)).not.toContain(input.apiKey);
  expect(existsSync(target.key)).toBe(false);
  expect(changed).not.toHaveBeenCalled();
  const result = await target.client.backup.restore({ password, archive, revision: preview.revision });
  expect(result).toEqual({ summary, recoveryFile: null });
  expect(changed).toHaveBeenCalledExactlyOnceWith({ type: 'backup.restored' });
  expect(existsSync(source.key)).toBe(false);
  expect(existsSync(target.key)).toBe(false);
  expect(await target.client.providers.get(id)).toEqual(await source.core.providers.get(id));
  expect(await target.core.providers.list()).toMatchObject([{ id, inUse: true, customModelCount: 1 }]);
  expect(await target.core.settings.get(sitesModel)).toEqual(model);
  expect(await target.core.settings.get(colorTheme)).toMatchObject({ updatedAt: null });
});

it('replaces data with an empty backup and can restore the encrypted recovery copy', async () => {
  const { client, core, options } = await setup();
  const { archive } = await client.backup.create(password);
  const { id } = await core.providers.create(input);
  await core.settings.set({ key: colorTheme, value: 'light' });
  const { removedProviders, revision } = await client.backup.inspect({ archive, password });
  expect(removedProviders).toEqual([input.name]);
  const { recoveryFile } = await client.backup.restore({ archive, password, revision });
  expect(path.dirname(recoveryFile!)).toBe(options.backups);
  expect(await client.backup.summary()).toEqual({ providers: 0, settings: 0 });
  expect(await core.settings.get(colorTheme)).toMatchObject({ value: 'system', updatedAt: null });
  expect(await core.providers.list()).toEqual([]);
  const recovery = { archive: readFileSync(recoveryFile!, 'utf8'), password };
  expect(recovery.archive).not.toContain(input.apiKey);
  const preview = await client.backup.inspect(recovery);
  await client.backup.restore({ ...recovery, revision: preview.revision });
  expect(await core.providers.get(id)).toMatchObject(input);
  expect(await core.settings.get(colorTheme)).toMatchObject({ value: 'light' });
});

it('rejects invalid files, credentials, versions and stale previews without writing or publishing', async () => {
  const { app, core, options, client } = await setup();
  const { archive } = await client.backup.create(password);
  await core.settings.set({ key: colorTheme, value: 'dark' });
  const { revision } = await client.backup.inspect({ password, archive });
  await core.settings.set({ key: colorTheme, value: 'light' });
  const changed = vi.fn();
  core.subscribe(changed);
  const tampered = archive.slice(0, 50) + (archive[50] === 'A' ? 'B' : 'A') + archive.slice(51);
  await expect(client.backup.create(' '.repeat(3))).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
  await expect(client.backup.inspect({ password, archive: 'FOUNDRY.2.abc' })).rejects.toMatchObject({ code: 'UNSUPPORTED_BACKUP' });
  await expect(client.backup.inspect({ password, archive: tampered })).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
  await expect(client.backup.restore({ password: 'wrong', archive, revision })).rejects.toMatchObject({ code: 'INVALID_BACKUP' });
  await expect(client.backup.restore({ password, archive, revision })).rejects.toMatchObject({ code: 'BACKUP_CHANGED' });
  const post = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password, archive }) };
  const response = await app.request(`${backupPath}/restore`, post);
  expect(response.status).toBe(400);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  const foreign = await app.request(`${backupPath}/inspect`, { ...post, headers: { ...post.headers, Origin: 'https://example.com' } });
  expect(foreign.status).toBe(403);
  expect(await core.settings.get(colorTheme)).toMatchObject({ value: 'light' });
  expect(changed).not.toHaveBeenCalled();
  expect(existsSync(options.backups)).toBe(false);
});

it('aborts replacement if the recovery file cannot be saved', async () => {
  const { client, core, options } = await setup();
  const { archive } = await client.backup.create(password);
  const { id } = await core.providers.create(input);
  const { revision } = await client.backup.inspect({ archive, password });
  const changed = vi.fn();
  core.subscribe(changed);
  writeFileSync(options.backups, 'occupied');
  await expect(client.backup.restore({ archive, password, revision })).rejects.toMatchObject({ code: 'RECOVERY_FAILED' });
  expect(changed).not.toHaveBeenCalled();
  expect(await core.providers.get(id)).toMatchObject(input);
});

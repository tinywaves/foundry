import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import type { SettingsPayload } from '@dhzh/foundry-shared';
import { FoundryEventHub } from '../src/events/hub';
import { SETTINGS_CHANGED_EVENT } from '../src/features/settings/events';
import { readStoredSettings } from '../src/features/settings/repository';
import { SettingsService } from '../src/features/settings/service';
import { OpenPathService } from '../src/features/open-path/service';
import { createApiApp } from '../src/server/api';
import { openFoundryStorage } from '../src/storage/index';

const { join } = path;

it('opens the config folder through the shared path opener', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-settings-folder-'));
  const storage = openFoundryStorage(directory);
  const openedPaths: string[] = [];
  const configFolder = join(directory, '配置文件夹 with spaces');
  const service = new SettingsService(storage, configFolder);
  const openPathService = new OpenPathService(
    directory,
    configFolder,
    (target) => {
      openedPaths.push(target);
    },
  );
  const app = createApiApp(storage, { settingsService: service, openPathService });

  try {
    await mkdir(configFolder, { recursive: true });
    const settingsResponse = await app.request('/api/settings');
    expect(settingsResponse.status).toBe(200);
    expect(await settingsResponse.json()).toMatchObject({ configFolder });
    expect(openedPaths).toEqual([]);

    const response = await app.request('/api/open-path', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: configFolder }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ path: configFolder });
    expect(openedPaths).toEqual([configFolder]);

    const denied = await app.request('/api/open-path', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: '/another-folder' }),
    });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({
      error: { code: 'OPEN_PATH_NOT_ALLOWED' },
    });
    expect(openedPaths).toEqual([configFolder]);

    const invalid = await app.request('/api/open-path', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: 'relative-folder' }),
    });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({
      error: { code: 'INVALID_OPEN_PATH' },
    });
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('returns and persists only supported workspace settings', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-settings-normalization-'));
  const storage = openFoundryStorage(directory);
  const settings = storage.readSettings();
  const app = createApiApp(storage);
  try {
    await writeFile(join(directory, 'settings.json'), JSON.stringify({
      workspace: { ...settings.workspace, unsupported: true },
      features: {
        library: { unsupported: true },
        agent: { provider: 'retained-provider' },
      },
    }));
    const response = await app.request('/api/settings');
    const payload = await response.json() as SettingsPayload;
    expect(Object.keys(payload.workspace)).toEqual(['language-region']);
    expect(Object.keys(payload).toSorted((left, right) => left.localeCompare(right))).toEqual(['configFolder', 'workspace']);

    const updated = await app.request('/api/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'zh-CN' }),
    });
    expect(updated.status).toBe(200);
    const stored = JSON.parse(await readFile(join(directory, 'settings.json'), 'utf8')) as unknown;
    expect(stored).toEqual({
      workspace: {
        'language-region': { ...settings.workspace['language-region'], language: 'zh-CN' },
      },
    });
  } finally {
    storage.close();
    await rm(directory, { recursive: true, force: true });
  }
});

it('persists workspace settings and publishes changes', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'foundry-settings-'));
  const database = openFoundryStorage(directory);

  try {
    const eventHub = new FoundryEventHub();
    const events: Array<{ type: string; data: unknown }> = [];
    eventHub.subscribe((event) => {
      events.push(event);
    });
    const app = createApiApp(database, { eventHub });

    const initialResponse = await app.request('/api/settings');
    expect(initialResponse.status).toBe(200);
    const initial = await initialResponse.json() as SettingsPayload;
    expect(initial.workspace['language-region'].language).toBe('system');
    expect(Object.keys(initial).toSorted((left, right) => left.localeCompare(right))).toEqual(['configFolder', 'workspace']);

    const updateResponse = await app.request('/api/settings', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        language: 'zh-CN',
        timezone: 'UTC',
      }),
    });
    expect(updateResponse.status).toBe(200);
    const updated = await updateResponse.json() as SettingsPayload;
    expect(updated.workspace['language-region']['time-zone']).toBe('UTC');
    expect(updated.workspace['language-region'].language).toBe('zh-CN');
    expect(Object.keys(updated).toSorted((left, right) => left.localeCompare(right))).toEqual(['configFolder', 'workspace']);
    const settingsFile = await readFile(join(database.path, 'settings.json'), 'utf8');
    expect(JSON.parse(settingsFile)).toEqual({ workspace: updated.workspace });
    expect(events).toEqual(expect.arrayContaining([
      expect.objectContaining({
        type: SETTINGS_CHANGED_EVENT,
        data: { fields: ['language', 'timezone'] },
      }),
    ]));

    const persisted = openFoundryStorage(database.path);
    const stored = readStoredSettings(persisted);
    persisted.close();
    expect(stored.workspace['language-region'].language).toBe('zh-CN');
    expect(existsSync(join(directory, 'settings.json'))).toBe(true);
    const databaseStat = await stat(join(database.path, 'settings.json'));
    expect(databaseStat.mode & 0o777).toBe(0o600);
  } finally {
    database.close();
    await rm(directory, { recursive: true, force: true });
  }
});

import { readdirSync } from 'node:fs';
import SQLite from 'better-sqlite3';
import { assert, expect, it } from 'vitest';
import { monospaceFont, providerInput, settingAddress } from '@foundry/contracts';
import { temporaryDatabase } from '../../../../../tests/fixture';
import { createCore } from '../../create-core';

it(
  'migrates a fresh database and preserves the composite key through reset and reactivation',
  async ({ onTestFinished }) => {
    const { options, dispose } = temporaryDatabase();
    onTestFinished(dispose);
    const core = await createCore(options);
    const before = Date.now();
    const saved = await core.settings.set({ key: monospaceFont, value: 'system' });
    assert.isNotNull(saved);
    core.close();

    const reopened = await createCore(options);
    const db = new SQLite(options.database, { readonly: true });
    onTestFinished(() => {
      db.close();
      reopened.close();
    });
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(reopened.settings.get(monospaceFont)).toEqual(saved);
    const select = db.prepare('SELECT * FROM settings');
    expect(saved.updatedAt).toBeGreaterThanOrEqual(before);
    expect(saved.updatedAt).toBeLessThanOrEqual(Date.now());
    expect(select.all()).toEqual([{
      ...settingAddress(monospaceFont),
      value: saved.value,
      created_at: saved.updatedAt,
      updated_at: saved.updatedAt,
      deleted_at: null,
    }]);
    reopened.settings.reset(monospaceFont);
    expect(select.get()).toMatchObject({ deleted_at: expect.any(Number) });
    const next = await reopened.settings.set({ key: monospaceFont, value: 'system' });
    assert.isNotNull(next);
    expect(select.all()).toEqual([{
      ...settingAddress(monospaceFont),
      value: next.value,
      created_at: saved.updatedAt,
      updated_at: next.updatedAt,
      deleted_at: null,
    }]);
  },
);

it('retains the encrypted provider key across a switch change and soft deletion', async ({ onTestFinished }) => {
  const { options, dispose } = temporaryDatabase();
  onTestFinished(dispose);
  const core = await createCore(options);
  const db = new SQLite(options.database, { readonly: true });
  onTestFinished(() => {
    db.close();
    core.close();
  });
  const input = providerInput.parse({
    name: 'Local',
    protocol: 'ollama',
    baseUrl: 'http://localhost:11434',
    apiKey: 'test-key',
  });
  const { id } = core.providers.create(input);
  const select = db.prepare<[string], { api_key: string; updated_at: number }>('SELECT * FROM providers WHERE id = ?');
  const saved = select.get(id);
  assert.isDefined(saved);
  expect(saved.api_key).toBeTruthy();
  expect(saved.api_key).not.toBe(input.apiKey);
  core.providers.setEnabled(id, false);
  const disabled = select.get(id);
  expect(disabled).toEqual({ ...saved, enabled: 0, updated_at: expect.any(Number) });
  core.providers.setEnabled(id, false);
  expect(select.get(id)).toEqual(disabled);
  core.providers.delete(id);
  const deleted = select.get(id);
  assert.isDefined(deleted);
  expect(deleted).toEqual({ ...disabled, updated_at: expect.any(Number), deleted_at: deleted.updated_at });
});

it(
  'backs up a recognized database before migration and refuses incompatible history',
  async ({ onTestFinished }) => {
    const { options, dispose } = temporaryDatabase();
    onTestFinished(dispose);
    const core = await createCore(options);
    core.close();
    const db = new SQLite(options.database);
    db.exec('DROP TABLE providers; DELETE FROM __drizzle_migrations WHERE rowid = (SELECT max(rowid) FROM __drizzle_migrations)');
    db.close();
    const upgraded = await createCore(options);
    upgraded.close();
    expect(readdirSync(options.backups)).toHaveLength(1);
    const modified = new SQLite(options.database);
    modified.exec('UPDATE __drizzle_migrations SET hash = \'unrecognized\'');
    modified.close();
    await expect(createCore(options)).rejects.toThrow('Unsupported database migration history');
  },
);

import { readdirSync } from 'node:fs';
import SQLite from 'better-sqlite3';
import { expect, it } from 'vitest';
import { monoFont, settingAddress } from '@foundry/contracts';
import { temporaryDatabase } from '../../../../../tests/fixture';
import { createCore } from '../../create-core';

it(
  'migrates a fresh database and preserves the composite key through reset and reactivation',
  async ({ onTestFinished }) => {
    const { options, dispose } = temporaryDatabase();
    onTestFinished(dispose);
    const core = await createCore(options);
    const before = Date.now();
    const saved = core.settings.set({ key: monoFont, value: 'ibm-plex-mono' });
    core.close();

    const reopened = await createCore(options);
    const db = new SQLite(options.database, { readonly: true });
    onTestFinished(() => {
      db.close();
      reopened.close();
    });
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(reopened.settings.get(monoFont)).toEqual(saved);
    const select = db.prepare('SELECT * FROM settings');
    expect(saved.updatedAt).toBeGreaterThanOrEqual(before);
    expect(saved.updatedAt).toBeLessThanOrEqual(Date.now());
    expect(select.all()).toEqual([{
      ...settingAddress(monoFont),
      value: saved.value,
      created_at: saved.updatedAt,
      updated_at: saved.updatedAt,
      deleted_at: null,
    }]);
    reopened.settings.reset(monoFont);
    expect(select.get()).toMatchObject({ deleted_at: expect.any(Number) });
    const next = reopened.settings.set({ key: monoFont, value: 'jetbrains-mono' });
    expect(select.all()).toEqual([{
      ...settingAddress(monoFont),
      value: next.value,
      created_at: saved.updatedAt,
      updated_at: next.updatedAt,
      deleted_at: null,
    }]);
  },
);

it(
  'backs up a recognized database before migration and refuses incompatible history',
  async ({ onTestFinished }) => {
    const { options, dispose } = temporaryDatabase();
    onTestFinished(dispose);
    const core = await createCore(options);
    core.close();
    const db = new SQLite(options.database);
    db.exec('DROP TABLE settings; DELETE FROM __drizzle_migrations');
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

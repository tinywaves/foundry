import { createHash } from 'node:crypto';
import { count, isNull } from 'drizzle-orm';
import { settingAddress, settingKey } from '@foundry/contracts';
import type { BackupSnapshot } from '@foundry/contracts';
import type { Database, LocalDatabase, QueryDatabase } from '../../infra/database/connection';
import { providers } from '../../infra/database/schema/providers';
import { settings } from '../../infra/database/schema/settings';
import { ServiceError } from '../../infra/service-error';

type Rows = Pick<BackupSnapshot, 'providers' | 'settings'>;

export function revision(rows: Rows, archive: string, source: string) {
  return createHash('sha256').update(source).update(archive).update(JSON.stringify(rows)).digest('hex');
}

function changed() {
  return new ServiceError('BACKUP_CHANGED', 'Data changed. Preview the backup again', 409);
}

function snapshot(providerRows: Array<typeof providers.$inferSelect>, settingRows: Array<typeof settings.$inferSelect>) {
  return {
    providers: providerRows.map(({ deletedAt: _, ...row }) => row),
    settings: settingRows.map(({ module, panel, card, row, value, createdAt, updatedAt }) => ({
      key: settingKey.parse([module, panel, card, row].join('.')),
      value,
      createdAt,
      updatedAt,
    })),
  };
}

const order = [settings.module, settings.panel, settings.card, settings.row];

function localSnapshot(db: LocalDatabase) {
  return snapshot(
    db.select().from(providers).where(isNull(providers.deletedAt)).orderBy(providers.id).all(),
    db.select().from(settings).where(isNull(settings.deletedAt)).orderBy(...order).all(),
  );
}

export function createBackupRepository(db: Database, source: string) {
  async function read() {
    if ('$client' in db) {
      return db.transaction(() => localSnapshot(db));
    }
    const [items, saved] = await db.batch([
      db.select().from(providers).where(isNull(providers.deletedAt)).orderBy(providers.id),
      db.select().from(settings).where(isNull(settings.deletedAt)).orderBy(...order),
    ]);
    return snapshot(items, saved);
  }

  return {
    read,
    async summary() {
      const query: QueryDatabase = db;
      const [items, saved] = await Promise.all([
        query.select({ count: count() }).from(providers).where(isNull(providers.deletedAt)).get(),
        query.select({ count: count() }).from(settings).where(isNull(settings.deletedAt)).get(),
      ]);
      return { providers: items!.count, settings: saved!.count };
    },
    revision: (rows: Rows, archive: string) => revision(rows, archive, source),
    async replace(rows: Rows, archive: string, expected: string, saveRecovery: () => void) {
      const saved = rows.settings.map(({ key, ...row }) => ({ ...settingAddress(key), ...row }));
      if ('$client' in db) {
        db.transaction((tx) => {
          if (revision(localSnapshot(db), archive, source) !== expected) {
            throw changed();
          }
          saveRecovery();
          tx.delete(settings).run();
          tx.delete(providers).run();
          for (const row of rows.providers) {
            tx.insert(providers).values(row).run();
          }
          for (const row of saved) {
            tx.insert(settings).values(row).run();
          }
        }, { behavior: 'immediate' });
        return;
      }

      saveRecovery();
      await db.batch([
        db.delete(settings),
        db.delete(providers),
        ...rows.providers.map((row) => db.insert(providers).values(row)),
        ...saved.map((row) => db.insert(settings).values(row)),
      ]);
    },
  };
}

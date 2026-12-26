import { createHash } from 'node:crypto';
import { count, isNull } from 'drizzle-orm';
import { settingAddress, settingKey } from '@foundry/contracts';
import type { BackupSnapshot } from '@foundry/contracts';
import type { Database } from '../../infra/database/connection';
import { providers } from '../../infra/database/schema/providers';
import { settings } from '../../infra/database/schema/settings';
import { ServiceError } from '../../infra/service-error';

type Rows = Pick<BackupSnapshot, 'providers' | 'settings'>;

export function revision(rows: Rows, archive: string) {
  return createHash('sha256').update(archive).update(JSON.stringify(rows)).digest('hex');
}

export function createBackupRepository(db: Database) {
  function read(): Rows {
    const providerRows = db.select().from(providers).where(isNull(providers.deletedAt)).orderBy(providers.id).all();
    const settingRows = db.select().from(settings).where(isNull(settings.deletedAt)).orderBy(settings.module, settings.panel, settings.card, settings.row).all();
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

  return {
    read: () => db.transaction(read),
    summary: () => db.transaction(() => ({
      providers: db.select({ count: count() }).from(providers).where(isNull(providers.deletedAt)).get()!.count,
      settings: db.select({ count: count() }).from(settings).where(isNull(settings.deletedAt)).get()!.count,
    })),
    replace(rows: Rows, archive: string, expected: string, saveRecovery: () => void) {
      db.transaction((tx) => {
        // Check again under the write lock after deriving the recovery key.
        if (revision(read(), archive) !== expected) {
          throw new ServiceError('BACKUP_CHANGED', 'Data changed. Preview the backup again', 409);
        }
        saveRecovery();
        tx.delete(settings).run();
        tx.delete(providers).run();
        for (const row of rows.providers) {
          tx.insert(providers).values(row).run();
        }
        for (const { key, ...row } of rows.settings) {
          tx.insert(settings).values({ ...settingAddress(key), ...row }).run();
        }
      }, { behavior: 'immediate' });
    },
  };
}

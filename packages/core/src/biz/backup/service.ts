import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { BackupInspect, BackupRestore, BackupSnapshot } from '@foundry/contracts';
import { version } from '../../../../../package.json';
import { ServiceError } from '../../infra/service-error';
import { credentialStore } from '../providers/credentials';
import { decryptBackup, encryptBackup } from './archive';
import { revision } from './repository';
import type { createBackupRepository } from './repository';

type Repository = ReturnType<typeof createBackupRepository>;
type Rows = ReturnType<Repository['read']>;

function summary(rows: Rows) {
  return { providers: rows.providers.length, settings: rows.settings.length };
}

export function createBackupService(repository: Repository, keyFile: string, backups: string, onRestore: () => void) {
  const vault = credentialStore(keyFile);

  async function create(password: string, rows = repository.read()) {
    const createdAt = Date.now();
    try {
      const snapshot: BackupSnapshot = {
        createdAt,
        appVersion: version,
        providers: rows.providers.map((row) => ({ ...row, apiKey: vault.read(row) })),
        settings: rows.settings,
      };
      const archive = await encryptBackup(snapshot, password);
      return { archive, createdAt, appVersion: version, summary: summary(rows) };
    } catch (error) {
      if (error instanceof ServiceError && error.code === 'BACKUP_TOO_LARGE') {
        throw error;
      }
      throw new ServiceError('BACKUP_FAILED', 'Could not back up all local data', 500, { cause: error });
    }
  }

  return {
    summary: repository.summary,
    create: (password: string) => create(password),
    async inspect({ archive, password }: BackupInspect) {
      const snapshot = await decryptBackup(archive, password);
      const current = repository.read();
      const ids = new Set(snapshot.providers.map(({ id }) => id));
      return {
        createdAt: snapshot.createdAt,
        appVersion: snapshot.appVersion,
        summary: summary(snapshot),
        current: summary(current),
        removedProviders: current.providers.filter(({ id }) => !ids.has(id)).map(({ name }) => name),
        revision: revision(current, archive),
      };
    },
    async restore({ archive, password, revision: expected }: BackupRestore) {
      const snapshot = await decryptBackup(archive, password);
      const current = repository.read();
      if (revision(current, archive) !== expected) {
        throw new ServiceError('BACKUP_CHANGED', 'Data changed. Preview the backup again', 409);
      }
      const recovery = current.providers.length > 0 || current.settings.length > 0
        ? await create(password, current)
        : null;
      const recoveryFile = recovery && path.join(backups, `before-restore-${recovery.createdAt}-${randomUUID()}.foundry`);
      const rows = {
        providers: snapshot.providers.map((row) => ({ ...row, apiKey: vault.seal(row.id, row.apiKey) })),
        settings: snapshot.settings,
      };
      repository.replace(rows, archive, expected, () => {
        if (recovery && recoveryFile) {
          try {
            mkdirSync(backups, { recursive: true, mode: 0o700 });
            writeFileSync(recoveryFile, recovery.archive, { flag: 'wx', mode: 0o600, flush: true });
          } catch (error) {
            throw new ServiceError('RECOVERY_FAILED', 'Could not save the recovery copy', 500, { cause: error });
          }
        }
      });
      onRestore();
      return { summary: summary(snapshot), recoveryFile };
    },
  };
}

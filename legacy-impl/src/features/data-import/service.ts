import type { Buffer } from 'node:buffer';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DATA_BACKUP_ENTRY } from '@dhzh/foundry-shared';
import type { CompleteDataImportInput, DataImportResult } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import { extractFoundryArchive } from '../../lib/backup/archive';
import { backupChecksum } from '../../lib/backup/snapshot';
import type { BackupEntry } from '../../lib/backup/snapshot';
import { decryptExportFile } from '../../lib/backup/crypto';
import { BackupCryptoError } from '../../lib/backup/errors';
import { removeBackupDirectory } from '../../lib/backup/temporary';
import { AgentsService } from '../agents/service';
import { SkillsService } from '../skills/service';
import { DataImportError, parseDataBackupManifest, parseImportData } from './contracts';
import { parseImportFiles } from './files';
import { agentConfigurationRevision, clearImportedAgentConfiguration, replaceImportedData, replaceImportedFiles } from './repository';

export class DataImportService {
  constructor(private readonly storage: FoundryStorage) {}

  completeImport({ apply, agentRevision }: CompleteDataImportInput): void {
    try {
      this.storage.transaction(() => {
        if (agentConfigurationRevision(this.storage) !== agentRevision) {
          throw new DataImportError('IMPORT_CHANGED', 'Agent configuration has changed since this import');
        }
        if (apply) {
          new AgentsService(this.storage).applyConfiguration();
          new SkillsService(this.storage).applyAssignments();
        } else {
          clearImportedAgentConfiguration(this.storage);
        }
      });
    } catch (error) {
      if (error instanceof DataImportError) {
        throw error;
      }
      throw new DataImportError(apply ? 'AGENT_APPLY_FAILED' : 'IMPORT_FAILED', apply
        ? 'Data was imported, but agent configuration could not be applied. Check agent file access and skill destination conflicts, then retry.'
        : 'Unable to clear imported agent configuration');
    }
  }

  async importData(sourcePath: string, passphrase: string): Promise<DataImportResult> {
    const directory = await mkdtemp(path.join(tmpdir(), 'foundry-import-'));
    try {
      const zipPath = path.join(directory, 'backup.zip');
      await decryptExportFile(sourcePath, zipPath, passphrase);
      const files = await extractFoundryArchive(zipPath, path.join(directory, 'extracted'));
      const manifest = parseDataBackupManifest(JSON.parse(await readFile(files['manifest.json'], 'utf8')));
      let replace: () => string;
      if (manifest.archiveVersion === 2) {
        if (Object.keys(files).length !== 2 || !Object.keys(files).includes(DATA_BACKUP_ENTRY)) {
          throw new DataImportError('INVALID_BACKUP', 'Invalid legacy backup entries');
        }
        const bytes = await readFile(files[DATA_BACKUP_ENTRY]);
        verifyChecksum(bytes, manifest.data);
        const data = parseImportData(JSON.parse(bytes.toString('utf8')));
        replace = () => replaceImportedData(this.storage, data);
      } else {
        const actual = new Set(Object.keys(files));
        const expected = ['manifest.json', ...manifest.files.map((file) => file.path), ...manifest.directories];
        if (new Set(expected).size !== expected.length || expected.length !== Object.keys(files).length
          || expected.some((entry) => !actual.has(entry))) {
          throw new DataImportError('INVALID_BACKUP', 'Backup entries do not match the manifest');
        }
        const entries: BackupEntry[] = manifest.directories.map((entry) => ({ path: entry, contents: null }));
        for (const file of manifest.files) {
          const contents = await readFile(files[file.path]);
          verifyChecksum(contents, file);
          entries.push({ path: file.path, contents });
        }
        const data = parseImportFiles(entries);
        replace = () => replaceImportedFiles(this.storage, data);
      }
      try {
        const agentRevision = replace();
        return { status: 'imported', agentRevision };
      } catch {
        throw new DataImportError('IMPORT_FAILED', 'Unable to import data');
      }
    } catch (error) {
      if (error instanceof DataImportError) {
        throw error;
      }
      if (error instanceof BackupCryptoError) {
        throw error.code === 'INVALID_PASSPHRASE'
          ? new DataImportError('INVALID_PASSPHRASE', 'Incorrect passphrase or corrupted backup')
          : new DataImportError('IMPORT_FAILED', 'Unable to read or decrypt the backup file');
      }
      throw new DataImportError('INVALID_BACKUP', 'The backup is invalid or unsupported');
    } finally {
      await removeBackupDirectory(directory);
    }
  }
}

function verifyChecksum(contents: Buffer, expected: { bytes: number; sha256: string }): void {
  if (contents.byteLength !== expected.bytes || backupChecksum(contents) !== expected.sha256) {
    throw new DataImportError('INVALID_BACKUP', 'Backup checksum does not match');
  }
}

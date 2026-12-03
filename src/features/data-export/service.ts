import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DATA_BACKUP_FORMAT, DATA_BACKUP_VERSION } from '@dhzh/foundry-shared';
import type { DataBackupManifest } from '@dhzh/foundry-shared';

import packageJson from '../../../package.json' with { type: 'json' };
import type { FoundryStorage } from '../../storage/store';
import { createFoundryArchive } from '../../lib/backup/archive';
import { encryptExportFile } from '../../lib/backup/crypto';
import { removeBackupDirectory } from '../../lib/backup/temporary';
import { readExportFiles } from './repository';
import { backupChecksum } from '../../lib/backup/snapshot';

export class DataExportService {
  constructor(private readonly storage: FoundryStorage) {}

  async createExport(passphrase: string) {
    const files = readExportFiles(this.storage);
    const directory = await mkdtemp(path.join(tmpdir(), 'foundry-export-'));
    try {
      const createdAt = new Date().toISOString();
      const manifestPath = path.join(directory, 'manifest.json');
      const archivePath = path.join(directory, 'foundry.zip');
      const encryptedPath = path.join(directory, 'foundry.foundry-backup');
      const manifest: DataBackupManifest = {
        format: DATA_BACKUP_FORMAT,
        archiveVersion: DATA_BACKUP_VERSION,
        appVersion: packageJson.version,
        createdAt,
        files: files.filter((file) => file.contents !== null).map((file) => ({
          path: file.path,
          bytes: file.contents!.byteLength,
          sha256: backupChecksum(file.contents!),
        })),
        directories: files.filter((file) => file.contents === null).map((file) => file.path),
      };
      const archiveFiles = [];
      for (const [index, file] of files.entries()) {
        if (file.contents === null) {
          archiveFiles.push({ entryPath: file.path });
        } else {
          const filePath = path.join(directory, `file-${index}`);
          await writeFile(filePath, file.contents, { mode: 0o600 });
          archiveFiles.push({ entryPath: file.path, filePath });
        }
      }
      await writeFile(manifestPath, JSON.stringify(manifest, null, 2), { mode: 0o600 });
      await createFoundryArchive([{ entryPath: 'manifest.json', filePath: manifestPath }, ...archiveFiles], archivePath);
      await encryptExportFile(archivePath, encryptedPath, passphrase);
      return {
        fileName: `foundry-${createdAt.replaceAll(':', '-')}.foundry-backup`,
        contents: await readFile(encryptedPath),
      };
    } finally {
      await removeBackupDirectory(directory);
    }
  }
}

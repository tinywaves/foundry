import { Buffer } from 'node:buffer';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { FoundryStorage } from '../../storage/store';
import { isStorageDirectory, STORAGE_TREE_DIRECTORIES } from '../../storage/directories';
import { isBackupEntry } from '../../lib/backup/archive';
import type { BackupEntry } from '../../lib/backup/snapshot';

export function readExportFiles(storage: FoundryStorage): BackupEntry[] {
  return storage.transaction(() => {
    const files: BackupEntry[] = [
      {
        path: 'settings.json',
        contents: Buffer.from(`${JSON.stringify(storage.readSettings(), null, 2)}\n`),
      },
    ];
    const visit = (relative: string): void => {
      const filename = path.join(storage.path, relative);
      let entry;
      try {
        entry = lstatSync(filename);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT' && isStorageDirectory(relative)) {
          files.push({ path: `${relative}/`, contents: null });
          return;
        }
        throw error;
      }
      const entryPath = `${relative}${entry.isDirectory() ? '/' : ''}`;
      if ((!entry.isDirectory() && !entry.isFile()) || entry.isSymbolicLink() || !isBackupEntry(entryPath)) {
        throw new Error('Backup sources must contain supported local files and directories');
      }
      files.push({ path: entryPath, contents: entry.isDirectory() ? null : readFileSync(filename) });
      if (!entry.isDirectory()) {
        return;
      }
      const names = readdirSync(filename).toSorted((a, b) => a.localeCompare(b));
      for (const name of names) {
        visit(`${relative}/${name}`);
      }
    };
    for (const directory of STORAGE_TREE_DIRECTORIES) {
      visit(directory);
    }
    return files;
  });
}

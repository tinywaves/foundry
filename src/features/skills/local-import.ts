import { Buffer } from 'node:buffer';
import { constants } from 'node:fs';
import { lstat, open, readdir } from 'node:fs/promises';
import path from 'node:path';
import { isSkillEntryPath, SKILL_IMPORT_MAX_BYTES, SKILL_IMPORT_MAX_ENTRIES } from '@dhzh/foundry-shared';
import type { StorageTreeEntry } from '../../storage/store';
import yauzl from 'yauzl';
import type { Entry } from 'yauzl';

import { invalidSkillImport, SkillFileError } from './contracts';

interface LocalSkillCandidate {
  source: string;
  entries: StorageTreeEntry[];
  hasUnsupportedEntries?: boolean;
}

export async function readLocalSkills(source: string): Promise<{ isBatch: boolean; candidates: LocalSkillCandidate[] }> {
  try {
    const info = await lstat(source);
    if (info.isSymbolicLink()) {
      invalidSkillImport('SKILL_IMPORT_SYMLINK_SOURCE', 'Select a skill source, not a symbolic link');
    }
    if (info.isFile() && (/\.(?:skill|zip)$/iu).test(source)) {
      assertImportSize(info.size);
      const { entries, unsupported } = await readSkillArchive(source);
      if (entries.some((entry) => entry.path === 'SKILL.md')) {
        if (unsupported.length > 0) {
          invalidSkillImport('SKILL_IMPORT_UNSUPPORTED_ENTRIES', 'The skill contains symbolic links or unsupported entries');
        }
        return { isBatch: false, candidates: [{ source: path.basename(source), entries }] };
      }
      // Discover skills at the first directory level only, including implicit ZIP directories.
      const roots = new Set(entries.filter((entry) => entry.contents === null || entry.path.includes('/'))
        .map((entry) => entry.path.split('/', 1)[0]));
      return {
        isBatch: true,
        candidates: [...roots].map((root) => ({
          source: root,
          hasUnsupportedEntries: unsupported.some((file) => file === root || file.startsWith(`${root}/`)),
          entries: entries.filter((entry) => entry.path.startsWith(`${root}/`))
            .map((entry) => ({ ...entry, path: entry.path.slice(root.length + 1) })),
        })),
      };
    }
    if (!info.isDirectory()) {
      invalidSkillImport('SKILL_IMPORT_INVALID_SOURCE', 'Select a skill folder or a .skill / .zip archive');
    }
    const entries: StorageTreeEntry[] = [];
    let size = 0;
    const visit = async (filename: string, relative: string): Promise<void> => {
      if (!isSkillEntryPath(relative) || relative.split('/').length > 32) {
        invalidSkillImport('SKILL_IMPORT_INVALID_PATH', 'The skill contains an invalid path');
      }
      if (entries.length >= SKILL_IMPORT_MAX_ENTRIES) {
        invalidSkillImport('SKILL_IMPORT_TOO_MANY_ENTRIES', 'The skill contains too many entries');
      }
      const entry = await lstat(filename);
      if (entry.isSymbolicLink() || (!entry.isFile() && !entry.isDirectory())) {
        invalidSkillImport('SKILL_IMPORT_UNSUPPORTED_ENTRIES', 'Skills must contain only regular files and directories');
      }
      if (entry.isDirectory()) {
        entries.push({ path: relative, contents: null });
        const children = await readdir(filename);
        for (const child of children) {
          await visit(path.join(filename, child), `${relative}/${child}`);
        }
      } else {
        assertImportSize(size + entry.size);
        // Open the file itself without following a replacement symlink or blocking on a FIFO.
        const file = await open(filename, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
        try {
          const current = await file.stat();
          if (!current.isFile()) {
            invalidSkillImport('SKILL_IMPORT_UNSUPPORTED_ENTRIES', 'Select a regular skill file');
          }
          assertImportSize(size + current.size);
          const chunks: Buffer[] = [];
          let count: number;
          do {
            const chunk = Buffer.alloc(64 * 1024);
            ({ bytesRead: count } = await file.read(chunk));
            size += count;
            assertImportSize(size);
            if (count > 0) {
              chunks.push(chunk.subarray(0, count));
            }
          } while (count > 0);
          entries.push({ path: relative, contents: Buffer.concat(chunks).toString('base64') });
        } finally {
          await file.close();
        }
      }
    };
    const children = await readdir(source);
    if (!children.includes('SKILL.md')) {
      invalidSkillImport('SKILL_IMPORT_MISSING_SKILL_MD', 'The selected folder must contain SKILL.md at its root');
    }
    for (const child of children) {
      await visit(path.join(source, child), child);
    }
    return { isBatch: false, candidates: [{ source: path.basename(source), entries }] };
  } catch (error) {
    if (error instanceof SkillFileError) {
      throw error;
    }
    throw new SkillFileError('SKILL_IMPORT_READ_FAILED', 'Unable to read the selected skill source', 400);
  }
}

function assertImportSize(size: number): void {
  if (size > SKILL_IMPORT_MAX_BYTES) {
    throw new SkillFileError('SKILL_IMPORT_TOO_LARGE', 'Skills must be at most 32 MiB', 413);
  }
}

async function readSkillArchive(filename: string): Promise<{ entries: StorageTreeEntry[]; unsupported: string[] }> {
  let zip: yauzl.ZipFile;
  try {
    zip = await new Promise<yauzl.ZipFile>((resolve, reject) => {
      yauzl.open(filename, { lazyEntries: true, autoClose: false, strictFileNames: true }, (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      });
    });
  } catch {
    invalidSkillImport('SKILL_IMPORT_INVALID_ARCHIVE', 'Select a valid .skill or .zip archive');
  }
  const entries: StorageTreeEntry[] = [];
  const unsupported: string[] = [];
  let size = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      zip.on('error', reject);
      zip.on('end', resolve);
      zip.on('entry', (entry: Entry) => {
        void (async () => {
          const isDirectory = entry.fileName.endsWith('/');
          const file = isDirectory ? entry.fileName.slice(0, -1) : entry.fileName;
          const kind = (entry.externalFileAttributes >>> 16) & 0o17_0000;
          if (entries.length >= SKILL_IMPORT_MAX_ENTRIES) {
            invalidSkillImport('SKILL_IMPORT_TOO_MANY_ENTRIES', 'The archive contains too many files');
          }
          if (!isSkillEntryPath(file) || ![0, 0o10_0000, 0o04_0000].includes(kind)
            || (kind === 0o04_0000 && !isDirectory) || (kind === 0o10_0000 && isDirectory)) {
            unsupported.push(file);
            entries.push({ path: file, contents: null });
            zip.readEntry();
            return;
          }
          size += entry.uncompressedSize;
          if (size > SKILL_IMPORT_MAX_BYTES) {
            throw new SkillFileError('SKILL_IMPORT_TOO_LARGE', 'Skills must be at most 32 MiB', 413);
          }
          let contents: string | null = null;
          if (!isDirectory) {
            const stream = await new Promise<NodeJS.ReadableStream>((res, rej) => {
              zip.openReadStream(entry, (error, result) => error ? rej(error) : res(result));
            });
            const chunks: Buffer[] = [];
            let read = 0;
            for await (const chunk of stream) {
              const buffer = Buffer.from(chunk);
              read += buffer.length;
              if (read > entry.uncompressedSize || read > SKILL_IMPORT_MAX_BYTES) {
                invalidSkillImport('SKILL_IMPORT_INVALID_ARCHIVE', 'Invalid archive size');
              }
              chunks.push(buffer);
            }
            contents = Buffer.concat(chunks).toString('base64');
          }
          entries.push({ path: file, contents });
          zip.readEntry();
        })().catch(reject);
      });
      zip.readEntry();
    });
  } catch (error) {
    if (error instanceof SkillFileError) {
      throw error;
    }
    invalidSkillImport('SKILL_IMPORT_INVALID_ARCHIVE', 'Unable to read the skill archive');
  } finally {
    zip.close();
  }
  return { entries, unsupported };
}

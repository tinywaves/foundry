import { createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import yauzl from 'yauzl';
import type { Entry } from 'yauzl';
import yazl from 'yazl';
import { DATA_BACKUP_ENTRY, isSkillEntryPath, isValidSkillName } from '@dhzh/foundry-shared';
import { STORAGE_DIRECTORIES, STORAGE_TREE_DIRECTORIES } from '../../storage/directories';

const MANIFEST_ENTRY_PATH = 'manifest.json';
const STORAGE_ENTRY_ROOTS = STORAGE_TREE_DIRECTORIES.map((directory) => `${directory}/`);
const INSTRUCTION_ENTRY_PATTERN = new RegExp(String.raw`^${STORAGE_DIRECTORIES.instructions}/[a-f0-9-]+\.md$`, 'u');
const AGENT_ENTRY_PATTERN = new RegExp(String.raw`^${STORAGE_DIRECTORIES.agents}/[a-z0-9-]+\.json$`, 'u');
export function isBackupEntry(filename: string): boolean {
  if ([MANIFEST_ENTRY_PATH, DATA_BACKUP_ENTRY, 'settings.json', ...STORAGE_ENTRY_ROOTS].includes(filename)
    || INSTRUCTION_ENTRY_PATTERN.test(filename)
    || AGENT_ENTRY_PATTERN.test(filename)) {
    return true;
  }
  const [root, name, ...parts] = filename.replace(/\/$/u, '').split('/');
  return root === STORAGE_DIRECTORIES.skills && Boolean(name) && name === name.trim() && isValidSkillName(name)
    && (parts.length === 0 ? filename.endsWith('/') : isSkillEntryPath(parts.join('/')));
}

export interface ArchiveInputFile {
  entryPath: string;
  filePath?: string;
}

export async function createFoundryArchive(
  files: readonly ArchiveInputFile[],
  outputPath: string,
): Promise<void> {
  const zip = new yazl.ZipFile();
  for (const file of files) {
    if (file.filePath) {
      zip.addFile(file.filePath, file.entryPath, { compress: true });
    } else {
      zip.addEmptyDirectory(file.entryPath, { mode: 0o700 });
    }
  }
  zip.end();
  await pipeline(zip.outputStream, createWriteStream(outputPath, { mode: 0o600 }));
}

export async function extractFoundryArchive(
  zipPath: string,
  outputDirectory: string,
): Promise<Record<string, string>> {
  const zip = await openZip(zipPath);
  const extractedPaths = new Map<string, string>();

  try {
    await new Promise<void>((resolve, reject) => {
      const fail = (error: unknown) => {
        reject(error instanceof Error ? error : new Error(String(error)));
      };

      const extractEntry = async (entry: Entry): Promise<void> => {
        if (!isBackupEntry(entry.fileName)) {
          throw new Error('The Foundry archive contains an unexpected file');
        }
        const kind = (entry.externalFileAttributes >>> 16) & 0o17_0000;
        if (![0, 0o10_0000, 0o04_0000].includes(kind) || (kind === 0o04_0000 && !entry.fileName.endsWith('/'))
          || extractedPaths.has(entry.fileName)) {
          throw new Error('The Foundry archive contains an invalid file');
        }

        const destinationPath = path.join(outputDirectory, entry.fileName);
        await mkdir(path.dirname(destinationPath), { recursive: true, mode: 0o700 });
        if (entry.fileName.endsWith('/')) {
          await mkdir(destinationPath, { recursive: true, mode: 0o700 });
          extractedPaths.set(entry.fileName, destinationPath);
          zip.readEntry();
          return;
        }
        await pipeline(
          await openEntryStream(zip, entry),
          createWriteStream(destinationPath, { mode: 0o600 }),
        );
        extractedPaths.set(entry.fileName, destinationPath);
        zip.readEntry();
      };

      zip.on('error', fail);
      zip.on('end', resolve);
      zip.on('entry', (entry: Entry) => {
        void extractEntry(entry).catch(fail);
      });

      zip.readEntry();
    });
  } catch (error) {
    await rm(outputDirectory, { recursive: true, force: true });
    throw error;
  } finally {
    zip.close();
  }

  if (!extractedPaths.has(MANIFEST_ENTRY_PATH)) {
    await rm(outputDirectory, { recursive: true, force: true });
    throw new Error('The Foundry archive is incomplete');
  }

  return Object.fromEntries(extractedPaths);
}

function openZip(zipPath: string): Promise<yauzl.ZipFile> {
  return new Promise((resolve, reject) => {
    yauzl.open(
      zipPath,
      {
        autoClose: false,
        lazyEntries: true,
        strictFileNames: true,
      },
      (error, zip) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(zip);
      },
    );
  });
}

function openEntryStream(
  zip: yauzl.ZipFile,
  entry: Entry,
): Promise<NodeJS.ReadableStream> {
  return new Promise((resolve, reject) => {
    zip.openReadStream(entry, (error, stream) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(stream);
    });
  });
}

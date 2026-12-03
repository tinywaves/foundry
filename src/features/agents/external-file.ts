import { randomUUID } from 'node:crypto';
import {
  chmodSync,
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { syncDirectory } from '../../storage/files';
import type { AgentDefinition } from './definitions';
import {
  removeInstructionBlocks,
  renderInstructionDocument,
} from './document';

function writeExternalTextAtomic(
  filename: string,
  contents: string,
): void {
  const directory = path.dirname(filename);
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const mode = existsSync(filename)
    ? statSync(filename).mode & 0o777
    : 0o600;
  const temporary = `${filename}.${randomUUID()}.tmp`;

  try {
    const fd = openSync(temporary, 'wx', mode);
    try {
      if (process.platform !== 'win32') {
        chmodSync(temporary, mode);
      }
      writeFileSync(fd, contents);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temporary, filename);
    syncDirectory(directory);
  } finally {
    rmSync(temporary, { force: true });
  }
}

export function writeAgentInstructionDocument(
  definition: AgentDefinition,
  contents: string[],
  isRemoval: boolean,
): void {
  const hasFile = existsSync(definition.filePath);
  if (isRemoval && !hasFile) {
    return;
  }
  const existing = hasFile
    ? readFileSync(definition.filePath, 'utf8')
    : '';
  const next = isRemoval
    ? removeInstructionBlocks(existing)
    : renderInstructionDocument(existing, contents);
  writeExternalTextAtomic(definition.filePath, next);
}

export function validateAgentInstructionDocument(definition: AgentDefinition): void {
  if (existsSync(definition.filePath)) {
    readFileSync(definition.filePath, 'utf8');
  }
}

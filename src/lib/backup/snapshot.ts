import type { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';

export interface BackupEntry {
  path: string;
  contents: Buffer | null;
}

export function backupChecksum(contents: Uint8Array): string {
  return createHash('sha256').update(contents).digest('hex');
}

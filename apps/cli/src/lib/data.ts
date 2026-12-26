import { readFile, stat } from 'node:fs/promises';
import process from 'node:process';
import { createInterface } from 'node:readline/promises';
import { text } from 'node:stream/consumers';
import { ApiError } from '@foundry/client';
import type { createClient } from '@foundry/client';
import { backupLimit, backupPassword } from '@foundry/contracts';
import { runWithClient } from './operation';
import { failure, output } from './output';

export const archiveFile = { type: 'positional', required: true, description: 'Encrypted Foundry backup' } as const;

async function prompt(label: string) {
  // Terminal mode suppresses echo. Leave readline's output unset so it never redraws the secret.
  const reader = createInterface({ input: process.stdin, terminal: true });
  const abort = new AbortController();
  reader.once('SIGINT', () => abort.abort());
  reader.once('close', () => abort.abort());
  process.stderr.write(label);
  try {
    return await reader.question('', { signal: abort.signal });
  } finally {
    reader.close();
    process.stderr.write('\n');
  }
}

async function readPassword(shouldConfirm: boolean) {
  const raw = process.stdin.isTTY ? await prompt('Backup password: ') : await text(process.stdin);
  const password = raw.replace(/\r?\n$/, '');
  if (!backupPassword.safeParse(password).success) {
    throw new ApiError('INVALID_PASSWORD', 'Enter a nonblank backup password of up to 1024 characters');
  }
  if (shouldConfirm && process.stdin.isTTY && await prompt('Confirm password: ') !== password) {
    throw new ApiError('INVALID_PASSWORD', 'Passwords do not match');
  }
  return password;
}

export async function readBackup(file: string) {
  const info = await stat(file);
  if (!info.isFile() || info.size > backupLimit) {
    throw new ApiError('INVALID_BACKUP', 'Expected a backup file up to 64 MiB');
  }
  return readFile(file, 'utf8');
}

export function dataRunner(devEntry?: URL) {
  type Client = ReturnType<typeof createClient>['backup'];
  return async (
    args: { port?: string; json?: boolean },
    action: (client: Client, password: string) => Promise<unknown>,
    shouldConfirmPassword = false,
  ) => {
    try {
      const password = await readPassword(shouldConfirmPassword);
      const result = await runWithClient(args.port, devEntry, (client) => action(client.backup, password));
      output(result, args.json, JSON.stringify(result, null, 2));
    } catch (error) {
      failure(error, args.json, 'BACKUP_FAILED');
    }
  };
}
export type RunData = ReturnType<typeof dataRunner>;

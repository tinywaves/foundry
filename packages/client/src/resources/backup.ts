import { backupCreated, backupPath, backupPreview, backupRestored, backupSummary } from '@foundry/contracts';
import type { BackupInspect, BackupRestore } from '@foundry/contracts';
import type { Transport } from '../transport';

export function backupClient(request: Transport) {
  function post<T>(action: string, schema: { parse: (data: unknown) => T }, input: object) {
    return request(`${backupPath}/${action}`, schema, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(60_000),
    });
  }
  return {
    summary: () => request(backupPath, backupSummary),
    create: (password: string) => post('create', backupCreated, { password }),
    inspect: (input: BackupInspect) => post('inspect', backupPreview, input),
    restore: (input: BackupRestore) => post('restore', backupRestored, input),
  };
}

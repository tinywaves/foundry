import type { CompleteDataImportInput, DataImportErrorCode, DataImportResult } from '@dhzh/foundry-shared';

export class ImportRequestError extends Error {
  constructor(readonly code: DataImportErrorCode) {
    super(code);
  }
}

export async function importData(file: File, passphrase: string): Promise<DataImportResult> {
  const response = await fetch('/api/data-import', {
    method: 'POST',
    headers: {
      'content-type': 'application/octet-stream',
      'x-foundry-passphrase': encodeURIComponent(passphrase),
    },
    body: file,
  });
  await assertResponse(response);
  return response.json() as Promise<DataImportResult>;
}

export async function completeImport(input: CompleteDataImportInput): Promise<void> {
  const response = await fetch('/api/data-import/agents', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  await assertResponse(response);
}

async function assertResponse(response: Response): Promise<void> {
  if (response.ok) {
    return;
  }
  let code: DataImportErrorCode = 'IMPORT_FAILED';
  try {
    const payload = await response.json() as { error?: { code?: string } };
    const value = payload.error?.code;
    if (value === 'INVALID_BACKUP' || value === 'INVALID_PASSPHRASE' || value === 'IMPORT_CHANGED' || value === 'AGENT_APPLY_FAILED') {
      code = value;
    }
  } catch {}
  throw new ImportRequestError(code);
}

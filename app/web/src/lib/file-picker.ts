import type { FilePickerInput, FilePickerResult } from '@dhzh/foundry-shared';

export class FilePickerApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export async function pickLocalPath(input: FilePickerInput): Promise<string | null> {
  const response = await fetch('/api/file-picker', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const payload = await response.json() as { error?: { code?: string; message?: string } };
    throw new FilePickerApiError(payload.error?.code ?? 'FILE_PICKER_FAILED', payload.error?.message ?? 'Unable to open file picker');
  }
  return (await response.json() as FilePickerResult).path;
}

import type { FilePickerInput } from '@dhzh/foundry-shared';

export class FilePickerError extends Error {
  constructor(readonly code: 'INVALID_FILE_PICKER_INPUT' | 'FILE_PICKER_BUSY' | 'FILE_PICKER_UNAVAILABLE' | 'FILE_PICKER_FAILED', message: string, readonly status: 400 | 409 | 500 | 503) {
    super(message);
  }
}

export function parseFilePickerInput(value: unknown): FilePickerInput {
  if (!value || typeof value !== 'object' || !('kind' in value)
    // Keep literal checks so TypeScript narrows the untrusted kind without a cast.
    // eslint-disable-next-line unicorn/prefer-includes-over-repeated-comparisons
    || (value.kind !== 'file' && value.kind !== 'directory' && value.kind !== 'file-or-directory')) {
    throw new FilePickerError('INVALID_FILE_PICKER_INPUT', 'kind must be file, directory, or file-or-directory', 400);
  }
  const input: FilePickerInput = { kind: value.kind };
  if ('title' in value) {
    if (typeof value.title !== 'string' || value.title.length > 200 || (/\p{Cc}/u).test(value.title)) {
      throw new FilePickerError('INVALID_FILE_PICKER_INPUT', 'title must be at most 200 characters without control characters', 400);
    }
    input.title = value.title;
  }
  if ('extensions' in value) {
    if (!Array.isArray(value.extensions) || value.extensions.length > 20
      || value.extensions.some((extension) => typeof extension !== 'string' || !(/^[a-z0-9]{1,16}$/iu).test(extension))) {
      throw new FilePickerError('INVALID_FILE_PICKER_INPUT', 'extensions must contain file extensions without leading dots', 400);
    }
    input.extensions = [...new Set<string>(value.extensions)];
  }
  return input;
}

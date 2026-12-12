import path from 'node:path';
import type { FilePickerInput, FilePickerResult } from '@dhzh/foundry-shared';

import { FilePickerError, parseFilePickerInput } from './contracts';
import { openNativeFilePicker } from './native';

export class FilePickerService {
  private isPicking = false;

  constructor(private readonly open: (input: FilePickerInput) => Promise<FilePickerResult> = openNativeFilePicker) {}

  async pick(input: FilePickerInput): Promise<FilePickerResult> {
    if (this.isPicking) {
      throw new FilePickerError('FILE_PICKER_BUSY', 'A file picker is already open', 409);
    }
    const options = parseFilePickerInput(input);
    this.isPicking = true;
    try {
      const result = await this.open(options);
      if (result.path !== null && (typeof result.path !== 'string' || !path.isAbsolute(result.path) || result.path.includes('\0'))) {
        throw new FilePickerError('FILE_PICKER_FAILED', 'The native file picker returned an invalid path', 500);
      }
      return { path: result.path };
    } finally {
      this.isPicking = false;
    }
  }
}

import path from 'node:path';
import type { FilePickerInput } from '@foundry/contracts';
import { pickPath } from '../infra/pick-path';
import { ServiceError } from '../infra/service-error';

export function createFilePicker() {
  let isBusy = false;
  return async (input: FilePickerInput) => {
    if (isBusy) {
      throw new ServiceError('FILE_PICKER_BUSY', 'A file picker is already open', 409);
    }
    isBusy = true;
    try {
      const selected = await pickPath(input);
      if (selected !== null && (!path.isAbsolute(selected) || selected.includes('\0'))) {
        throw new Error('Invalid selection');
      }
      return { path: selected };
    } catch (error) {
      if (error instanceof ServiceError) {
        throw error;
      }
      throw new ServiceError('FILE_PICKER_FAILED', 'Could not select a local path', 500, { cause: error });
    } finally {
      isBusy = false;
    }
  };
}
export type FilePicker = ReturnType<typeof createFilePicker>;

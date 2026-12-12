import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';

import { FilePickerError, parseFilePickerInput } from './contracts';
import type { FilePickerService } from './service';

export function createFilePickerRoutes(service: FilePickerService): Hono {
  const app = new Hono();
  app.post('/', bodyLimit({
    maxSize: 4096,
    onError: (c) => c.json({ error: { code: 'INVALID_FILE_PICKER_INPUT', message: 'File picker options are too large' } }, 400),
  }), async (c) => {
    try {
      let input: unknown;
      try {
        input = await c.req.json();
      } catch {
        throw new FilePickerError('INVALID_FILE_PICKER_INPUT', 'Request body must be valid JSON', 400);
      }
      return c.json(await service.pick(parseFilePickerInput(input)));
    } catch (error) {
      return error instanceof FilePickerError ? c.json({ error: { code: error.code, message: error.message } }, error.status) : c.json({ error: { code: 'FILE_PICKER_FAILED', message: 'Unable to open the native file picker' } }, 500);
    }
  });
  return app;
}

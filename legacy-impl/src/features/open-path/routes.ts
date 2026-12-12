import type { Context } from 'hono';
import { Hono } from 'hono';

import { OpenPathError, parseOpenPathInput } from './contracts';
import type { OpenPathService } from './service';

export function createOpenPathRoutes(service: OpenPathService): Hono {
  const app = new Hono();

  app.post('/', async (c) => {
    try {
      const input = parseOpenPathInput(await readJson(c));
      return c.json(service.open(input.path));
    } catch (error) {
      if (error instanceof OpenPathError) {
        return c.json(
          { error: { code: error.code, message: error.message } },
          error.status,
        );
      }
      throw error;
    }
  });

  return app;
}

async function readJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new OpenPathError(
      'INVALID_OPEN_PATH',
      'Request body must be valid JSON',
      400,
    );
  }
}

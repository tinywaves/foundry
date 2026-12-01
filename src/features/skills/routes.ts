import type { Context } from 'hono';
import { Hono } from 'hono';

import {
  parseCreateSkillInput,
  SkillInputError,
  SkillNameConflictError,
  SkillNotFoundError,
} from './contracts';
import type { SkillsService } from './service';

export function createSkillRoutes(service: SkillsService): Hono {
  const app = new Hono();
  app.get('/', (c) => c.json(service.list()));
  app.get('/:name', (c) => {
    try {
      return c.json(service.get(c.req.param('name')));
    } catch (error) {
      return skillError(c, error);
    }
  });
  app.post('/', async (c) => {
    try {
      let input: unknown;
      try {
        input = await c.req.json();
      } catch {
        throw new SkillInputError('Request body must be valid JSON');
      }
      return c.json(service.create(parseCreateSkillInput(input)), 201);
    } catch (error) {
      return skillError(c, error);
    }
  });
  return app;
}

function skillError(c: Context, error: unknown) {
  if (error instanceof SkillInputError) {
    return c.json({ error: { code: error.code, message: error.message } }, 400);
  }
  if (error instanceof SkillNameConflictError) {
    return c.json({ error: { code: error.code, message: error.message } }, 409);
  }
  if (error instanceof SkillNotFoundError) {
    return c.json({ error: { code: error.code, message: error.message } }, 404);
  }
  throw error;
}

import type { Context } from 'hono';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { SkillAgentNotFoundError, SkillLinkConflictError } from '../../agents/skill-links';

import {
  parseCreateSkillInput,
  parseUpdateSkillAssignmentInput,
  parseSaveSkillFilesInput,
  SkillFileError,
  SkillInputError,
  SkillNameConflictError,
  SkillNotFoundError,
} from './contracts';
import type { SkillsService } from './service';

export function createSkillRoutes(service: SkillsService): Hono {
  const app = new Hono();
  app.post('/import/url', bodyLimit({
    maxSize: 16 * 1024,
    onError: (c) => c.json({ error: { code: 'SKILL_IMPORT_INVALID_URL', message: 'Import requires a file URL' } }, 400),
  }), async (c) => {
    try {
      const result = await service.importUrl(await readInput(c));
      return c.json(result, result.imported.length > 0 ? 201 : 200);
    } catch (error) {
      return skillError(c, error);
    }
  });
  app.post('/import/local', bodyLimit({
    maxSize: 16 * 1024,
    onError: (c) => c.json({ error: { code: 'SKILL_IMPORT_INVALID_SOURCE', message: 'Import requires a local source path' } }, 400),
  }), async (c) => {
    try {
      const result = await service.importLocal(await readInput(c));
      return c.json(result, result.imported.length > 0 ? 201 : 200);
    } catch (error) {
      return skillError(c, error);
    }
  });
  app.get('/agents/assignments', (c) => c.json(service.assignments()));
  app.put('/:name/agents/:id', async (c) => {
    try {
      const input = parseUpdateSkillAssignmentInput(await readInput(c));
      return c.json(service.setAssignment(c.req.param('name'), c.req.param('id'), input.assigned));
    } catch (error) {
      return skillError(c, error);
    }
  });
  app.get('/', (c) => c.json(service.list()));
  app.get('/:name', (c) => {
    try {
      return c.json(service.detail(c.req.param('name')));
    } catch (error) {
      return skillError(c, error);
    }
  });
  app.post('/', async (c) => {
    try {
      const input = await readInput(c);
      return c.json(service.create(parseCreateSkillInput(input)), 201);
    } catch (error) {
      return skillError(c, error);
    }
  });
  app.put('/:name', async (c) => {
    try {
      const value = await readInput(c);
      if (value && typeof value === 'object' && 'files' in value) {
        const input = parseSaveSkillFilesInput(value);
        return c.json(service.saveFiles(c.req.param('name'), input.files));
      }
      return c.json(service.update(c.req.param('name'), parseCreateSkillInput(value)));
    } catch (error) {
      return skillError(c, error);
    }
  });
  app.delete('/:name', (c) => {
    try {
      service.delete(c.req.param('name'));
      return c.body(null, 204);
    } catch (error) {
      return skillError(c, error);
    }
  });
  return app;
}

async function readInput(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new SkillInputError('Request body must be valid JSON');
  }
}

export function skillError(c: Context, error: unknown) {
  if (error instanceof SkillFileError) {
    return c.json({ error: { code: error.code, message: error.message } }, error.status);
  }
  if (error instanceof SkillAgentNotFoundError) {
    return c.json({ error: { code: error.code, message: error.message } }, 404);
  }
  if (error instanceof SkillLinkConflictError) {
    return c.json({ error: { code: error.code, message: error.message } }, 409);
  }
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

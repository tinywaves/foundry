import { Hono } from 'hono';
import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { backupCreate, backupInspect, backupLimit, backupRestore } from '@foundry/contracts';
import { ServiceError } from '@foundry/core';
import type { Core } from '@foundry/core';
import { readJson } from '../lib/json';

async function input<T>(c: Context, schema: { safeParse: (value: unknown) => { data?: T } }) {
  const { data } = schema.safeParse(await readJson(c));
  if (!data) {
    throw new ServiceError('INVALID_BACKUP', 'Invalid backup request', 400);
  }
  return data;
}

export function backupRoutes(service: Core['backup']) {
  const routes = new Hono();
  routes.use('*', bodyLimit({
    maxSize: backupLimit + 8192,
    onError: (c) => c.json({ error: { code: 'BACKUP_TOO_LARGE', message: 'The backup exceeds 64 MiB' } }, 413),
  }));
  routes.get('/', (c) => c.json(service.summary()));
  routes.post('/create', async (c) => {
    const { password } = await input(c, backupCreate);
    return c.json(await service.create(password));
  });
  routes.post('/inspect', async (c) => c.json(await service.inspect(await input(c, backupInspect))));
  routes.post('/restore', async (c) => c.json(await service.restore(await input(c, backupRestore))));
  return routes;
}

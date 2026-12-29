import { Hono } from 'hono';
import { d1Credentials, dataSourceId, sourceAction } from '@foundry/contracts';
import { ServiceError } from '@foundry/core';
import type { Core } from '@foundry/core';
import { readJson } from '../lib/json';

export function dataSourceRoutes(service: Core['sources']) {
  const routes = new Hono();
  routes.get('/', (c) => c.json(service.status()));
  routes.get('/:id', (c) => {
    const id = dataSourceId.safeParse(c.req.param('id'));
    if (!id.success) {
      throw new ServiceError('INVALID_SOURCE', 'Check the data source ID', 400);
    }
    return c.json(service.get(id.data));
  });
  routes.post('/d1/databases', async (c) => {
    const result = d1Credentials.safeParse(await readJson(c));
    if (!result.success) {
      throw new ServiceError('INVALID_SOURCE', 'Check the account ID and API token', 400);
    }
    return c.json(await service.d1Databases(result.data, c.req.raw.signal));
  });
  routes.post('/', async (c) => {
    const result = sourceAction.safeParse(await readJson(c));
    if (!result.success) {
      throw new ServiceError('INVALID_SOURCE', 'Check the data source configuration', 400);
    }
    return c.json(await service.execute(result.data));
  });
  return routes;
}

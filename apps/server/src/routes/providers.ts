import { Hono } from 'hono';
import type { Context } from 'hono';
import {
  providerEnabledInput,
  providerId,
  providerInput,
  providerPreview,
} from '@foundry/contracts';
import { ServiceError } from '@foundry/core';
import type { Core } from '@foundry/core';
import { readJson } from '../lib/json';

function id(c: Context) {
  const parsed = providerId.safeParse(c.req.param('id'));
  if (!parsed.success) {
    throw new ServiceError('INVALID_PROVIDER_ID', 'Expected a provider ID', 400);
  }
  return parsed.data;
}

async function input(c: Context) {
  const parsed = providerInput.safeParse(await readJson(c));
  if (!parsed.success) {
    throw new ServiceError('INVALID_PROVIDER', 'Invalid provider configuration', 400);
  }
  return parsed.data;
}

export function providersRoutes(core: Core) {
  const routes = new Hono();
  routes.get('/', async (c) => c.json(await core.providers.list()));
  routes.post('/', async (c) => c.json(await core.providers.create(await input(c)), 201));
  routes.get('/:id', async (c) => c.json(await core.providers.get(id(c))));
  routes.put('/:id', async (c) => {
    const version = c.req.header('If-Unmodified-Version');
    return c.json(await core.providers.update(
      id(c),
      await input(c),
      version === undefined ? undefined : Number(version),
    ));
  });
  routes.put('/:id/enabled', async (c) => {
    const providerId = id(c);
    const change = providerEnabledInput.safeParse(await readJson(c));
    if (!change.success) {
      throw new ServiceError('INVALID_PROVIDER', 'Expected a boolean enabled flag', 400);
    }
    return c.json(await core.providers.setEnabled(providerId, change.data.enabled));
  });
  routes.delete('/:id', async (c) => c.json(await core.providers.delete(id(c))));
  routes.get('/:id/models', async (c) => c.json(await core.providers.models(id(c))));
  routes.post('/models', async (c) => {
    const input = providerPreview.safeParse(await readJson(c));
    if (!input.success) {
      throw new ServiceError('INVALID_PROVIDER', 'Invalid provider connection', 400);
    }
    return c.json(await core.providers.previewModels(input.data, c.req.raw.signal));
  });
  return routes;
}

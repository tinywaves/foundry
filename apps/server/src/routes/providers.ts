import { Hono } from 'hono';
import type { Context } from 'hono';
import {
  pickerTitle,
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

export function providersRoutes(service: Core['providers']) {
  const routes = new Hono();
  routes.get('/', (c) => c.json(service.list()));
  routes.post('/', async (c) => c.json(service.create(await input(c)), 201));
  routes.get('/:id', (c) => c.json(service.get(id(c))));
  routes.put('/:id', async (c) => c.json(service.update(id(c), await input(c))));
  routes.put('/:id/enabled', async (c) => {
    const providerId = id(c);
    const change = providerEnabledInput.safeParse(await readJson(c));
    if (!change.success) {
      throw new ServiceError('INVALID_PROVIDER', 'Expected a boolean enabled flag', 400);
    }
    return c.json(service.setEnabled(providerId, change.data.enabled));
  });
  routes.delete('/:id', (c) => c.json(service.delete(id(c))));
  routes.get('/:id/models', async (c) => c.json(await service.models(id(c))));
  routes.post('/models', async (c) => {
    const input = providerPreview.safeParse(await readJson(c));
    if (!input.success) {
      throw new ServiceError('INVALID_PROVIDER', 'Invalid provider connection', 400);
    }
    return c.json(await service.previewModels(input.data, c.req.raw.signal));
  });
  routes.post('/icon', async (c) => {
    const options = pickerTitle.safeParse(await readJson(c));
    if (!options.success) {
      throw new ServiceError('INVALID_PICKER', 'Invalid icon selection options', 400);
    }
    return c.json(await service.pickIcon(options.data.title));
  });
  return routes;
}

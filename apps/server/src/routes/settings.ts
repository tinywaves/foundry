import type { Context } from 'hono';
import { Hono } from 'hono';
import { ServiceError } from '@foundry/core';
import type { Core } from '@foundry/core';
import { settingKey, settingChange, settingValue } from '@foundry/contracts';

function requireKey(c: Context) {
  const key = settingKey.safeParse(c.req.param('key'));
  if (!key.success) {
    throw new ServiceError('SETTING_NOT_FOUND', 'Unknown setting', 404);
  }
  return key.data;
}

export function settingsRoutes(core: Core) {
  const routes = new Hono();
  routes.get('/', async (c) => c.json(await core.settings.list()));
  routes.get('/fonts', async (c) => c.json(await core.settings.fonts()));
  routes.get('/:key', async (c) => c.json(await core.settings.get(requireKey(c))));
  routes.put('/:key', async (c) => {
    const key = requireKey(c);
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      throw new ServiceError('INVALID_JSON', 'Expected a JSON body', 400);
    }
    const value = settingValue.safeParse(body);
    const change = settingChange.safeParse({ key, value: value.data?.value });
    const saved = change.success ? await core.settings.set(change.data) : null;
    if (!saved) {
      throw new ServiceError('INVALID_SETTING', 'Invalid value for this setting', 400);
    }
    return c.json(saved);
  });
  routes.delete('/:key', async (c) => c.json(await core.settings.reset(requireKey(c))));
  return routes;
}

import { Hono } from 'hono';
import type { Core } from '@foundry/core';
import { settingKey, settingChange, settingValue } from '@foundry/contracts';

export function settingsRoutes(service: Core['settings']) {
  const routes = new Hono();
  routes.get('/', (c) => c.json(service.list()));
  routes.get('/fonts', async (c) => c.json(await service.fonts()));
  const unknownKey = { error: { code: 'SETTING_NOT_FOUND', message: 'Unknown setting' } };
  routes.get('/:key', (c) => {
    const key = settingKey.safeParse(c.req.param('key'));
    return key.success ? c.json(service.get(key.data)) : c.json(unknownKey, 404);
  });
  routes.put('/:key', async (c) => {
    const key = settingKey.safeParse(c.req.param('key'));
    if (!key.success) {
      return c.json(unknownKey, 404);
    }
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: { code: 'INVALID_JSON', message: 'Expected a JSON body' } }, 400);
    }
    const value = settingValue.safeParse(body);
    const change = settingChange.safeParse({ key: key.data, value: value.data?.value });
    const saved = change.success ? await service.set(change.data) : null;
    return saved
      ? c.json(saved)
      : c.json(
          { error: { code: 'INVALID_SETTING', message: 'Invalid value for this setting' } },
          400,
        );
  });
  routes.delete('/:key', (c) => {
    const key = settingKey.safeParse(c.req.param('key'));
    return key.success ? c.json(service.reset(key.data)) : c.json(unknownKey, 404);
  });
  return routes;
}

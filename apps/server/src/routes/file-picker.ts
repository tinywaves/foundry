import { Hono } from 'hono';
import { filePickerInput } from '@foundry/contracts';
import type { Core } from '@foundry/core';
import { readJson } from '../lib/json';

export function filePickerRoutes(pick: Core['pick']) {
  const routes = new Hono();
  routes.post('/', async (c) => {
    const input = filePickerInput.safeParse(await readJson(c));
    return input.success ? c.json(await pick(input.data)) : c.json({ error: { code: 'INVALID_PICKER', message: 'Invalid selection options' } }, 400);
  });
  return routes;
}

import type { Context } from 'hono';
import { ServiceError } from '@foundry/core';

export async function readJson(c: Context): Promise<unknown> {
  if (c.req.header('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    throw new ServiceError('INVALID_JSON', 'Expected application/json', 400);
  }
  try {
    return await c.req.json();
  } catch {
    throw new ServiceError('INVALID_JSON', 'Expected a JSON body', 400);
  }
}

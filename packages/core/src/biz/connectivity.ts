import type { PingResponse } from '@foundry/contracts';

export function ping(): PingResponse {
  return { service: 'foundry', status: 'ok', apiVersion: 1 };
}

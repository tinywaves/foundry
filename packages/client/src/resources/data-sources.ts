import { d1Databases, d1DatabasesPath, dataSourcesPath, sourceDetail, sourceStatus } from '@foundry/contracts';
import type { D1Credentials, SourceAction } from '@foundry/contracts';
import type { Transport } from '../transport';

export function dataSourceClient(request: Transport) {
  return {
    list: () => request(dataSourcesPath, sourceStatus),
    get: (id: string) => request(`${dataSourcesPath}/${encodeURIComponent(id)}`, sourceDetail),
    d1Databases: (credentials: D1Credentials, signal?: AbortSignal) => request(d1DatabasesPath, d1Databases, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
      signal: signal ?? AbortSignal.timeout(30_000),
    }),
    execute: (action: SourceAction) => request(dataSourcesPath, sourceStatus, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(action),
      signal: AbortSignal.timeout(60_000),
    }),
  };
}

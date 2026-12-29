import { serverIdentity, traceHeader } from '@foundry/contracts';
import type { ServerEvent } from '@foundry/contracts';
import type { Diagnostics } from './transport';
import { transport } from './transport';
import { dataSourceClient } from './resources/data-sources';
import { backupClient } from './resources/backup';
import { providersClient } from './resources/providers';
import { settingsClient } from './resources/settings';
import { subscribe } from './events';

export { ApiError } from './transport';

export async function assertCompatibleServer(base: string, traceId?: string) {
  const response = await fetch(base, {
    method: 'HEAD',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
    headers: traceId ? { [traceHeader]: traceId } : undefined,
  });
  // An API-only server has no Web page at the root.
  if (!response.ok && response.status !== 404) {
    throw Object.assign(new Error(`Server returned HTTP ${response.status}`), { code: 'HTTP_ERROR', status: response.status });
  }
  if (response.headers.get('Server') !== serverIdentity) {
    throw Object.assign(new Error('Incompatible Foundry server'), { code: 'INCOMPATIBLE_SERVER' });
  }
}

export function createClient(base: string, diagnostics?: Diagnostics) {
  const request = transport(base, diagnostics);
  return {
    sources: dataSourceClient(request),
    backup: backupClient(request),
    providers: providersClient(request),
    settings: settingsClient(request),
    subscribe: (refresh: (event?: ServerEvent) => void) => subscribe(
      base,
      refresh,
      diagnostics?.client === 'web' ? diagnostics.report : undefined,
    ),
  };
}

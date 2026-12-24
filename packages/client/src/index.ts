import { serverIdentity } from '@foundry/contracts';
import type { ServerEvent } from '@foundry/contracts';
import { transport } from './transport';
import { providersClient } from './resources/providers';
import { settingsClient } from './resources/settings';
import { subscribe } from './events';

export { ApiError } from './transport';

export async function assertCompatibleServer(base: string) {
  const response = await fetch(base, { method: 'HEAD', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000) });
  // An API-only server has no Web page at the root.
  if (!response.ok && response.status !== 404) {
    throw new Error(`Server returned HTTP ${response.status}`);
  }
  if (response.headers.get('Server') !== serverIdentity) {
    throw new Error('Incompatible Foundry server');
  }
}

export function createClient(base: string) {
  const request = transport(base);
  return {
    providers: providersClient(request),
    settings: settingsClient(request),
    subscribe: (refresh: (event?: ServerEvent) => void) => subscribe(base, refresh),
  };
}

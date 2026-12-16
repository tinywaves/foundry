import { openPath, openResponse, pingPath, pingResponse } from '@foundry/contracts';
import type { OpenTarget } from '@foundry/contracts';
import { transport } from './transport';
import { serverClient } from './resources/server';
import { settingsClient } from './resources/settings';
import { subscribe } from './events';

export { ApiError } from './transport';

export function createClient(base: string) {
  const request = transport(base);
  return {
    async ping() {
      const result = pingResponse.safeParse(await request(pingPath));
      if (!result.success) {
        throw new Error('Incompatible Foundry server');
      }
      return result.data;
    },
    async open(target: OpenTarget) {
      return openResponse.parse(await request(openPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      }));
    },
    server: serverClient(request),
    settings: settingsClient(request),
    subscribe: (refresh: () => void, onConnectionChange?: (isOpen: boolean) => void) =>
      subscribe(base, refresh, onConnectionChange),
  };
}

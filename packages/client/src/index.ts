import { pingPath, pingResponse } from '@foundry/contracts';
import { transport } from './transport';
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
    settings: settingsClient(request),
    subscribe: (refresh: () => void) => subscribe(base, refresh),
  };
}

import { filePickerPath, filePickerResponse, openPath, openResponse, pingPath, pingResponse } from '@foundry/contracts';
import type { FilePickerInput, OpenTarget, ServerEvent } from '@foundry/contracts';
import { transport } from './transport';
import { providersClient } from './resources/providers';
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
    async pick(input: FilePickerInput) {
      return filePickerResponse.parse(await request(filePickerPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: null,
      }));
    },
    providers: providersClient(request),
    server: serverClient(request),
    settings: settingsClient(request),
    subscribe: (refresh: (event?: ServerEvent) => void, onConnectionChange?: (isOpen: boolean) => void) =>
      subscribe(base, refresh, onConnectionChange),
  };
}

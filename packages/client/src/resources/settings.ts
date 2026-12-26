import { fontsResponse, settingsPath, settingsResponse, settingResponse, sitesModel } from '@foundry/contracts';
import type { SettingChange, SettingKey } from '@foundry/contracts';
import type { Transport } from '../transport';

const path = (key: SettingKey) => `${settingsPath}/${encodeURIComponent(key)}`;
export function settingsClient(request: Transport) {
  return {
    async fonts() {
      return request(`${settingsPath}/fonts`, fontsResponse);
    },
    async list() {
      return request(settingsPath, settingsResponse);
    },
    async get(key: SettingKey) {
      return request(path(key), settingResponse);
    },
    async set({ key, value }: SettingChange) {
      return request(
        path(key),
        settingResponse,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value }),
          ...(key === sitesModel && { signal: AbortSignal.timeout(20_000) }),
        },
      );
    },
    async reset(key: SettingKey) {
      return request(path(key), settingResponse, { method: 'DELETE' });
    },
  };
}

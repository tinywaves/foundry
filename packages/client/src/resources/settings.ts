import { fontsResponse, settingsPath, settingsResponse, settingResponse, sitesModel } from '@foundry/contracts';
import type { SettingChange, SettingKey } from '@foundry/contracts';
import type { Transport } from '../transport';

const path = (key: SettingKey) => `${settingsPath}/${encodeURIComponent(key)}`;
export function settingsClient(request: Transport) {
  return {
    async fonts() {
      return fontsResponse.parse(await request(`${settingsPath}/fonts`));
    },
    async list() {
      return settingsResponse.parse(await request(settingsPath));
    },
    async get(key: SettingKey) {
      return settingResponse.parse(await request(path(key)));
    },
    async set({ key, value }: SettingChange) {
      return settingResponse.parse(await request(
        path(key),
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value }),
          ...(key === sitesModel && { signal: AbortSignal.timeout(20_000) }),
        },
      ));
    },
    async reset(key: SettingKey) {
      return settingResponse.parse(await request(path(key), { method: 'DELETE' }));
    },
  };
}

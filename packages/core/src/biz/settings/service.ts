import {
  definitions,
  interfaceFont,
  parseModelSelection,
  settingChange,
  settingKey,
  settingResponse,
} from '@foundry/contracts';
import type { SettingKey, SettingChange, SettingsEvent } from '@foundry/contracts';
import { listFonts } from '../../infra/fonts';
import type { createSettingsRepository } from './repository';

export function createSettingsService(
  repository: ReturnType<typeof createSettingsRepository>,
  publish: (event: SettingsEvent) => void,
  hasModel: (providerId: string, modelId: string) => Promise<boolean>,
) {
  function get(key: SettingKey) {
    const saved = repository.get(key);
    if (key === interfaceFont && (saved?.value === 'serif' || saved?.value === 'mono')) {
      return settingResponse.parse({ key, value: definitions[key].defaultValue, updatedAt: null });
    }
    return settingResponse.parse({
      key,
      value: saved?.value ?? definitions[key].defaultValue,
      updatedAt: saved?.updatedAt ?? null,
    });
  }
  return {
    get,
    fonts: listFonts,
    list: () => settingKey.options.map((key) => get(key)),
    async set(input: SettingChange) {
      const change = settingChange.parse(input);
      const definition = definitions[change.key];
      if ('source' in definition && change.value !== definition.defaultValue) {
        if (definition.source === 'provider-models') {
          const selection = parseModelSelection(change.value);
          if (!selection || !await hasModel(selection.providerId, selection.modelId)) {
            return null;
          }
        } else {
          const families = await listFonts();
          if (!families.includes(change.value)) {
            return null;
          }
        }
      }
      const current = repository.get(change.key);
      if (current?.value !== change.value) {
        repository.save(change);
        publish({ type: 'settings.changed', key: change.key });
      }
      return get(change.key);
    },
    reset(key: SettingKey) {
      if (repository.reset(key)) {
        publish({ type: 'settings.changed', key });
      }
      return get(key);
    },
  };
}

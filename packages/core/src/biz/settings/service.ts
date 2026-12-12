import { definitions, settingChange, settingKey, settingResponse } from '@foundry/contracts';
import type { SettingKey, SettingChange, SettingsEvent } from '@foundry/contracts';
import type { createSettingsRepository } from './repository';

export function createSettingsService(
  repository: ReturnType<typeof createSettingsRepository>,
  publish: (event: SettingsEvent) => void,
) {
  function get(key: SettingKey) {
    const saved = repository.get(key);
    return settingResponse.parse({
      key,
      value: saved?.value ?? definitions[key].defaultValue,
      updatedAt: saved?.updatedAt ?? null,
    });
  }
  return {
    get,
    list: () => settingKey.options.map((key) => get(key)),
    set(input: SettingChange) {
      const change = settingChange.parse(input);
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

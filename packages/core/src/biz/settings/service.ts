import {
  definitions,
  interfaceFont,
  parseModelSelection,
  settingChange,
  settingKey,
  settingResponse,
} from '@foundry/contracts';
import type { SettingKey, SettingChange, SettingsEvent } from '@foundry/contracts';
import type { Log } from '@foundry/logging';
import { elapsed } from '@foundry/logging';
import { listFonts } from '../../infra/fonts';
import type { createSettingsRepository } from './repository';

function describe(key: SettingKey, saved?: { value: string; updatedAt: number }) {
  if (key === interfaceFont && (saved?.value === 'serif' || saved?.value === 'mono')) {
    return settingResponse.parse({ key, value: definitions[key].defaultValue, updatedAt: null });
  }
  return settingResponse.parse({
    key,
    value: saved?.value ?? definitions[key].defaultValue,
    updatedAt: saved?.updatedAt ?? null,
  });
}

export function createSettingsService(
  repository: ReturnType<typeof createSettingsRepository>,
  publish: (event: SettingsEvent) => void,
  hasModel: (providerId: string, modelId: string) => Promise<boolean>,
  log?: Log,
) {
  async function get(key: SettingKey) {
    log?.('settings.read', { key });
    return describe(key, await repository.get(key));
  }
  async function fonts() {
    const started = performance.now();
    const result = await listFonts();
    log?.('fonts.listed', { durationMs: elapsed(started), count: result.length });
    return result;
  }
  return {
    get,
    fonts,
    async list() {
      const rows = await repository.list();
      return settingKey.options.map((key) => describe(key, rows.get(key)));
    },
    async set(input: SettingChange) {
      const change = settingChange.parse(input);
      log?.('settings.validating', { key: change.key });
      const definition = definitions[change.key];
      if ('source' in definition && change.value !== definition.defaultValue) {
        if (definition.source === 'provider-models') {
          const selection = parseModelSelection(change.value);
          if (!selection || !await hasModel(selection.providerId, selection.modelId)) {
            return null;
          }
        } else {
          const families = await fonts();
          if (!families.includes(change.value)) {
            return null;
          }
        }
      }
      const current = await repository.get(change.key);
      if (current?.value === change.value) {
        log?.('settings.unchanged', { key: change.key, action: 'set' });
      } else {
        await repository.save(change);
        log?.('settings.changed', { key: change.key, action: 'set' });
        publish({ type: 'settings.changed', key: change.key });
      }
      return get(change.key);
    },
    async reset(key: SettingKey) {
      if (await repository.reset(key)) {
        log?.('settings.changed', { key, action: 'reset' });
        publish({ type: 'settings.changed', key });
      } else {
        log?.('settings.unchanged', { key, action: 'reset' });
      }
      return get(key);
    },
  };
}

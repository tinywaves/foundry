import type { createClient } from '@foundry/client';
import { ApiError } from '@foundry/client';
import { settingKey } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { runWithClient } from './operation';
import { failure, output } from './output';

export function parseKey(input?: string) {
  const result = settingKey.safeParse(input);
  if (!result.success) {
    throw new ApiError(
      'SETTING_NOT_FOUND',
      'Expected a known module.panel.card.row key. Run foundry settings list.',
    );
  }
  return result.data;
}

export function settingsRunner(devEntry?: URL) {
  type SettingsClient = ReturnType<typeof createClient>['settings'];
  return async (
    args: { port?: string; json?: boolean },
    action: (client: SettingsClient) => Promise<Setting | Setting[] | string[]>,
  ) => {
    try {
      const result = await runWithClient(args.port, devEntry, (client) => action(client.settings));
      const rows = Array.isArray(result) ? result : [result];
      output(result, args.json, rows.map((item) =>
        (typeof item === 'string' ? item : `${item.key} = ${item.value}`),
      ).join('\n'));
    } catch (error) {
      failure(error, args.json, 'SETTINGS_FAILED');
    }
  };
}
export type RunSettings = ReturnType<typeof settingsRunner>;

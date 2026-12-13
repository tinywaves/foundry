import { ApiError, createClient } from '@foundry/client';
import { settingKey } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { ensureServer, serverURL } from '@foundry/runtime';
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
    let child;
    try {
      const url = serverURL(args.port);
      child = await ensureServer(url, devEntry);
      const result = await action(createClient(url).settings);
      const rows = Array.isArray(result) ? result : [result];
      output(result, args.json, rows.map((item) =>
        (typeof item === 'string' ? item : `${item.key} = ${item.value}`),
      ).join('\n'));
    } catch (error) {
      failure(error, args.json, 'SETTINGS_FAILED');
    } finally {
      if (child?.connected) {
        child.disconnect();
      }
    }
  };
}
export type RunSettings = ReturnType<typeof settingsRunner>;

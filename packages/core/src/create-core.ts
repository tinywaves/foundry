import path from 'node:path';
import { definitions, systemProxy } from '@foundry/contracts';
import { createBackupRepository } from './biz/backup/repository';
import { createBackupService } from './biz/backup/service';
import { createProvidersRepository } from './biz/providers/repository';
import { createProvidersService } from './biz/providers/service';
import { openDatabase } from './infra/database/connection';
import type { DatabaseOptions } from './infra/database/connection';
import { createEvents } from './infra/events';
import { createSettingsRepository } from './biz/settings/repository';
import { createSettingsService } from './biz/settings/service';

export async function createCore(options: DatabaseOptions) {
  const db = await openDatabase(options);
  const events = createEvents();
  const key = path.join(path.dirname(options.database), 'providers.key');
  const settings = createSettingsRepository(db);
  const providers = createProvidersService(
    createProvidersRepository(db),
    key,
    events.publish,
    settings.getSitesProviderId,
    () => (settings.get(systemProxy)?.value ?? definitions[systemProxy].defaultValue) === 'on',
    options.log,
  );
  return {
    backup: createBackupService(createBackupRepository(db), key, options.backups, () => {
      providers.resetModelCache();
      events.publish({ type: 'backup.restored' });
    }),
    providers,
    settings: createSettingsService(settings, events.publish, providers.hasModel, options.log),
    subscribe: events.subscribe,
    close: () => db.$client.close(),
  };
}
export type Core = Awaited<ReturnType<typeof createCore>>;

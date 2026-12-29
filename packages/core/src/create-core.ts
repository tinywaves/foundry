import { definitions, systemProxy } from '@foundry/contracts';
import { createBackupRepository } from './biz/backup/repository';
import { createBackupService } from './biz/backup/service';
import { createSourceService } from './biz/data-sources/service';
import { createProvidersRepository } from './biz/providers/repository';
import { createProvidersService } from './biz/providers/service';
import type { DatabaseOptions } from './infra/database/connection';
import { createEvents } from './infra/events';
import { createSettingsRepository } from './biz/settings/repository';
import { createSettingsService } from './biz/settings/service';

export async function createCore(options: DatabaseOptions) {
  const events = createEvents();
  const sources = createSourceService(options, ({ db }, target) => {
    const settings = createSettingsRepository(db);
    const providers = createProvidersService(
      createProvidersRepository(db),
      events.publish,
      settings.getSitesProviderId,
      async () => {
        const proxy = await settings.get(systemProxy);
        return (proxy?.value ?? definitions[systemProxy].defaultValue) === 'on';
      },
      options.log,
    );
    return {
      backup: createBackupService(createBackupRepository(db, target), options.backups, () => {
        providers.resetModelCache();
        events.publish({ type: 'backup.restored' });
      }),
      providers,
      settings: createSettingsService(settings, events.publish, providers.hasModel, options.log),
    };
  }, (reload) => events.publish({ type: 'sources.changed', reload }));
  await sources.initialize();
  return {
    sources,
    get settings() {
      return sources.workspace().settings;
    },
    get providers() {
      return sources.workspace().providers;
    },
    get backup() {
      return sources.workspace().backup;
    },
    subscribe: events.subscribe,
    close: () => sources.close(),
  };
}
export type Core = Awaited<ReturnType<typeof createCore>>;

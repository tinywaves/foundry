import path from 'node:path';
import { definitions, systemProxy } from '@foundry/contracts';
import { createProvidersRepository } from './biz/providers/repository';
import { createProvidersService } from './biz/providers/service';
import type { ModelLogger } from './biz/providers/models';
import { openDatabase } from './infra/database/connection';
import type { DatabaseOptions } from './infra/database/connection';
import { createEvents } from './infra/events';
import { createSettingsRepository } from './biz/settings/repository';
import { createSettingsService } from './biz/settings/service';

export async function createCore(options: DatabaseOptions & { logger?: ModelLogger }) {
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
    options.logger,
  );
  return {
    providers,
    settings: createSettingsService(settings, events.publish, providers.hasModel),
    subscribe: events.subscribe,
    close: () => db.$client.close(),
  };
}
export type Core = Awaited<ReturnType<typeof createCore>>;

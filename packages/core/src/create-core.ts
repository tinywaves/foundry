import path from 'node:path';
import { definitions, systemProxy } from '@foundry/contracts';
import { createFilePicker } from './biz/file-picker';
import { createProvidersRepository } from './biz/providers/repository';
import { createProvidersService } from './biz/providers/service';
import type { ModelLogger } from './biz/providers/models';
import { openDatabase } from './infra/database/connection';
import type { DatabaseOptions } from './infra/database/connection';
import { createEvents } from './infra/events';
import { createSettingsRepository } from './biz/settings/repository';
import { createSettingsService } from './biz/settings/service';
import { ping } from './biz/connectivity';
import { createOpenService } from './biz/open';
import { createServerService } from './biz/server';
import type { ServerOptions } from './biz/server';

export async function createCore(options: DatabaseOptions & ServerOptions & { logger?: ModelLogger }) {
  const db = await openDatabase(options);
  const events = createEvents();
  const pick = createFilePicker();
  const key = path.join(path.dirname(options.database), 'providers.key');
  const settings = createSettingsRepository(db);
  const providers = createProvidersService(
    createProvidersRepository(db),
    key,
    pick,
    events.publish,
    settings.getSitesProviderId,
    () => (settings.get(systemProxy)?.value ?? definitions[systemProxy].defaultValue) === 'on',
    options.logger,
  );
  return {
    ping,
    pick,
    providers,
    open: createOpenService(options),
    server: createServerService(options),
    settings: createSettingsService(settings, events.publish, providers.hasModel),
    subscribe: events.subscribe,
    close: () => db.$client.close(),
  };
}
export type Core = Awaited<ReturnType<typeof createCore>>;

import { openDatabase } from './infra/database/connection';
import type { DatabaseOptions } from './infra/database/connection';
import { createEvents } from './infra/events';
import { createSettingsRepository } from './biz/settings/repository';
import { createSettingsService } from './biz/settings/service';
import { ping } from './biz/connectivity';

export async function createCore(options: DatabaseOptions) {
  const db = await openDatabase(options);
  const events = createEvents();
  return {
    ping,
    settings: createSettingsService(createSettingsRepository(db), events.publish),
    subscribe: events.subscribe,
    close: () => db.$client.close(),
  };
}
export type Core = Awaited<ReturnType<typeof createCore>>;

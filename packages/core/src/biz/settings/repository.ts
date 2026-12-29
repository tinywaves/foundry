import { and, eq, isNull } from 'drizzle-orm';
import { parseModelSelection, settingAddress, sitesModel } from '@foundry/contracts';
import type { SettingKey, SettingChange } from '@foundry/contracts';
import { settings } from '../../infra/database/schema/settings';
import type { QueryDatabase } from '../../infra/database/connection';

function active(key: SettingKey) {
  const address = settingAddress(key);
  return and(
    eq(settings.module, address.module),
    eq(settings.panel, address.panel),
    eq(settings.card, address.card),
    eq(settings.row, address.row),
    isNull(settings.deletedAt),
  );
}

export function createSettingsRepository(db: QueryDatabase) {
  function get(key: SettingKey) {
    return db.select().from(settings).where(active(key)).get();
  }
  async function getSitesProviderId() {
    const saved = await get(sitesModel);
    return saved && parseModelSelection(saved.value)?.providerId;
  }
  return {
    get,
    getSitesProviderId,
    async list() {
      const rows = await db.select().from(settings).where(isNull(settings.deletedAt)).all();
      return new Map(rows.map((row) => [[row.module, row.panel, row.card, row.row].join('.'), row]));
    },
    save({ key, value }: SettingChange) {
      const now = Date.now();
      const revision = { value, updatedAt: now, deletedAt: null };
      return db.insert(settings)
        .values({ ...settingAddress(key), ...revision, createdAt: now })
        .onConflictDoUpdate({
          target: [settings.module, settings.panel, settings.card, settings.row],
          set: revision,
        })
        .run();
    },
    async reset(key: SettingKey): Promise<{ module: string } | undefined> {
      const now = Date.now();
      return db
        .update(settings)
        .set({ updatedAt: now, deletedAt: now })
        .where(active(key))
        .returning({ module: settings.module })
        .get();
    },
  };
}

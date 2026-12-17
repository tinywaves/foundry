import { and, eq, isNull } from 'drizzle-orm';
import { parseModelSelection, settingAddress, sitesModel } from '@foundry/contracts';
import type { SettingKey, SettingChange } from '@foundry/contracts';
import { settings } from '../../infra/database/schema/settings';
import type { Database } from '../../infra/database/connection';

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

export function createSettingsRepository(db: Database) {
  function get(key: SettingKey) {
    return db.select().from(settings).where(active(key)).get();
  }
  function getSitesProviderId() {
    const saved = get(sitesModel);
    return saved && parseModelSelection(saved.value)?.providerId;
  }
  return {
    get,
    getSitesProviderId,
    save({ key, value }: SettingChange) {
      const now = Date.now();
      const revision = { value, updatedAt: now, deletedAt: null };
      db.insert(settings)
        .values({ ...settingAddress(key), ...revision, createdAt: now })
        .onConflictDoUpdate({
          target: [settings.module, settings.panel, settings.card, settings.row],
          set: revision,
        })
        .run();
    },
    reset(key: SettingKey) {
      const now = Date.now();
      return db
        .update(settings)
        .set({ updatedAt: now, deletedAt: now })
        .where(active(key))
        .run()
        .changes > 0;
    },
  };
}

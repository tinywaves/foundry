import type { ProviderSummary } from '@foundry/contracts';
import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import type { Database } from '../../infra/database/connection';
import { providers } from '../../infra/database/schema/providers';

export type ProviderRow = typeof providers.$inferSelect;

const active = (id: string) => and(eq(providers.id, id), isNull(providers.deletedAt));

export function createProvidersRepository(db: Database) {
  return {
    list(): ProviderSummary[] {
      return db.select({
        id: providers.id,
        name: providers.name,
        icon: providers.icon,
        protocol: providers.protocol,
        baseUrl: providers.baseUrl,
        enabled: providers.enabled,
        customModelCount: sql<number>`json_array_length(${providers.models})`,
      })
        .from(providers)
        .where(isNull(providers.deletedAt))
        .orderBy(providers.createdAt, providers.id)
        .all();
    },
    get(id: string) {
      return db.select().from(providers).where(active(id)).get();
    },
    insert(row: typeof providers.$inferInsert) {
      return db.insert(providers).values(row).returning().get();
    },
    update(id: string, row: Partial<ProviderRow>) {
      return db.update(providers).set({ ...row, updatedAt: Date.now() }).where(active(id)).returning().get();
    },
    setEnabled(id: string, isEnabled: boolean) {
      const result = db
        .update(providers)
        .set({ enabled: isEnabled, updatedAt: Date.now() })
        .where(and(active(id), ne(providers.enabled, isEnabled)))
        .run();
      return result.changes > 0;
    },
    remove(id: string) {
      const now = Date.now();
      return db.update(providers)
        .set({ updatedAt: now, deletedAt: now })
        .where(active(id))
        .returning({ id: providers.id })
        .get();
    },
  };
}

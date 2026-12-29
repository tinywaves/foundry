import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import type { QueryDatabase } from '../../infra/database/connection';
import { providers } from '../../infra/database/schema/providers';

export type ProviderRow = typeof providers.$inferSelect;

const active = (id: string) => and(eq(providers.id, id), isNull(providers.deletedAt));

export function createProvidersRepository(db: QueryDatabase) {
  return {
    list() {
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
    update(id: string, row: Partial<ProviderRow>, version: number): ProviderRow | undefined | Promise<ProviderRow | undefined> {
      return db.update(providers).set({ ...row, updatedAt: Math.max(Date.now(), version + 1) }).where(and(active(id), eq(providers.updatedAt, version))).returning().get();
    },
    async setEnabled(id: string, isEnabled: boolean): Promise<{ id: string } | undefined> {
      return db
        .update(providers)
        .set({ enabled: isEnabled, updatedAt: sql`max(${providers.updatedAt} + 1, ${Date.now()})` })
        .where(and(active(id), ne(providers.enabled, isEnabled)))
        .returning({ id: providers.id })
        .get();
    },
    async remove(id: string): Promise<{ id: string } | undefined> {
      const now = Date.now();
      return db.update(providers)
        .set({ updatedAt: now, deletedAt: now })
        .where(active(id))
        .returning({ id: providers.id })
        .get();
    },
  };
}

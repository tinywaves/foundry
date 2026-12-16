import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../infra/database/connection';
import { providers } from '../../infra/database/schema/providers';

export type ProviderRow = typeof providers.$inferSelect;

const active = (id: string) => and(eq(providers.id, id), isNull(providers.deletedAt));

export function createProvidersRepository(db: Database) {
  return {
    list() {
      return db.select({ id: providers.id, name: providers.name }).from(providers).where(isNull(providers.deletedAt)).orderBy(providers.createdAt, providers.id).all();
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
  };
}

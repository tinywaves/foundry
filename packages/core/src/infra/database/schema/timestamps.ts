import { integer } from 'drizzle-orm/sqlite-core';

export function timestamps() {
  return {
    createdAt: integer('created_at').notNull().$defaultFn(Date.now),
    updatedAt: integer('updated_at').notNull().$defaultFn(Date.now),
    deletedAt: integer('deleted_at'),
  };
}

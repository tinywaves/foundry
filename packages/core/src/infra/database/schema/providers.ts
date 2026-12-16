import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { ProviderModel, Provider } from '@foundry/contracts';
import { timestamps } from './timestamps';

export const providers = sqliteTable('providers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  protocol: text('protocol').$type<Provider['protocol']>().notNull(),
  baseUrl: text('base_url').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull(),
  website: text('website').notNull(),
  description: text('description').notNull(),
  icon: text('icon'),
  models: text('models', { mode: 'json' }).$type<ProviderModel[]>().notNull(),
  apiKey: text('api_key'),
  ...timestamps(),
});

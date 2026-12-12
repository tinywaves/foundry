import { primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { timestamps } from './timestamps';

export const settings = sqliteTable('settings', {
  module: text('module').notNull(),
  panel: text('panel').notNull(),
  card: text('card').notNull(),
  row: text('row').notNull(),
  value: text('value').notNull(),
  ...timestamps(),
}, (t) => [primaryKey({ columns: [t.module, t.panel, t.card, t.row] })]);

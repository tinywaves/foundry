import { drizzle } from 'drizzle-orm/sqlite-proxy';
import type { SourceInput } from '@foundry/contracts';
import { prepareD1 } from './schema';
import { d1Transport, listD1Databases } from './transport';

export const cloudflareD1 = {
  list: listD1Databases,
  async connect(folder: string, config: SourceInput['config'], mode: 'test' | 'open' | 'add') {
    const http = await d1Transport(config);
    try {
      await prepareD1(http, folder, mode);
      http.finishSetup();
      const db = drizzle(async (sql, params, method) => {
        const rows = await http.query(sql, params);
        return { rows: method === 'get' ? rows[0] : rows };
      }, async (queries) => {
        const results = await http.batch(queries);
        return results.map((rows) => ({ rows }));
      });
      return { db, close: http.close };
    } catch (error) {
      http.close();
      throw error;
    }
  },
};

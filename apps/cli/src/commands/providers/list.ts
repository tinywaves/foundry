import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import type { RunProviders } from '../../lib/providers';

export function list(run: RunProviders) {
  return defineCommand({
    meta: { description: 'List provider IDs, names and usage status' },
    args: { ...common },
    run: ({ args }) => run(args, async (client) => {
      const providers = await client.list();
      return providers.map(({ id, name, inUse }) => ({ id, name, inUse }));
    }),
  });
}

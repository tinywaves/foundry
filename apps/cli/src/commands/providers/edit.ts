import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { file, id, parseId, readProvider } from '../../lib/providers';
import type { RunProviders } from '../../lib/providers';

export function edit(run: RunProviders) {
  return defineCommand({
    meta: { description: 'Update provider fields from JSON' },
    args: { ...common, id, file },
    run: ({ args }) => run(args, async (client) => {
      const current = await client.get(parseId(args.id));
      return client.update(current.id, await readProvider(args.file, current), current.updatedAt);
    }),
  });
}

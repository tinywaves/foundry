import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { file, readProvider } from '../../lib/providers';
import type { RunProviders } from '../../lib/providers';

export function add(run: RunProviders) {
  return defineCommand({
    meta: { description: 'Create a provider from JSON' },
    args: { ...common, file },
    run: ({ args }) => run(args, async (client) => client.create(await readProvider(args.file))),
  });
}

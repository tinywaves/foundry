import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { id, parseId } from '../../lib/providers';
import type { RunProviders } from '../../lib/providers';

export function models(run: RunProviders) {
  return defineCommand({
    meta: { description: 'Discover models and merge custom models' },
    args: { ...common, id },
    run: ({ args }) => run(args, (client) => client.models(parseId(args.id))),
  });
}

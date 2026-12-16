import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { id, parseId } from '../../lib/providers';
import type { RunProviders } from '../../lib/providers';

export function get(run: RunProviders) {
  return defineCommand({
    meta: { description: 'Read a provider including its saved API key' },
    args: { ...common, id },
    run: ({ args }) => run(args, (client) => client.get(parseId(args.id))),
  });
}

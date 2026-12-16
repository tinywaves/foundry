import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import type { RunProviders } from '../../lib/providers';

export function list(run: RunProviders) {
  return defineCommand({
    meta: { description: 'List providers' },
    args: { ...common },
    run: ({ args }) => run(args, (client) => client.list()),
  });
}

import { defineCommand } from 'citty';
import { common, key } from '../../lib/args';
import { parseKey } from '../../lib/settings';
import type { RunSettings } from '../../lib/settings';

export function get(run: RunSettings) {
  return defineCommand({
    meta: { description: 'Get one setting' },
    args: { ...common, key },
    run: ({ args }) => run(args, (client) => client.get(parseKey(args.key))),
  });
}

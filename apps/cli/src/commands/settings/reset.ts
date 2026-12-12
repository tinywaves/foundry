import { defineCommand } from 'citty';
import { common, key } from '../../lib/args';
import { parseKey } from '../../lib/settings';
import type { RunSettings } from '../../lib/settings';

export function reset(run: RunSettings) {
  return defineCommand({
    meta: { description: 'Reset one setting' },
    args: { ...common, key },
    run: ({ args }) => run(args, (client) => client.reset(parseKey(args.key))),
  });
}

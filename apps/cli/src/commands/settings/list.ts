import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import type { RunSettings } from '../../lib/settings';

export function list(run: RunSettings) {
  return defineCommand({
    meta: { description: 'List effective settings' },
    args: common,
    run: ({ args }) => run(args, (client) => client.list()),
  });
}

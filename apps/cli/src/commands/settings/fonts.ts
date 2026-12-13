import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import type { RunSettings } from '../../lib/settings';

export function fonts(run: RunSettings) {
  return defineCommand({
    meta: { description: 'List installed font families for both font settings' },
    args: common,
    run: ({ args }) => run(args, (client) => client.fonts()),
  });
}

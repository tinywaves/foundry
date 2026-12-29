import { defineCommand } from 'citty';
import { common, confirm, isConfirmed } from '../../../lib/args';
import type { RunSource } from '../../../lib/sources';

export function repair(run: RunSource) {
  return defineCommand({
    meta: { name: 'repair', description: 'Back up an unreadable configuration and reset to Local' },
    args: { ...common, confirm },
    run: ({ args, rawArgs }) => {
      if (isConfirmed(rawArgs, args.json, 'reset the saved connections', 0)) {
        return run('repair', args);
      }
    },
  });
}

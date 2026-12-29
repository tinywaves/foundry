import { defineCommand } from 'citty';
import { common, confirm, isConfirmed } from '../../../lib/args';
import { id } from '../../../lib/sources';
import type { RunSource } from '../../../lib/sources';

export function remove(run: RunSource) {
  return defineCommand({
    meta: { name: 'remove', description: 'Forget an inactive connection and keep its database' },
    args: { ...common, id, confirm },
    run: ({ args, rawArgs }) => {
      if (isConfirmed(rawArgs, args.json, 'forget the saved connection')) {
        return run('remove', args);
      }
    },
  });
}

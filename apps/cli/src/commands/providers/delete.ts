import { defineCommand } from 'citty';
import { common, confirm, isConfirmed } from '../../lib/args';
import { id, parseId } from '../../lib/providers';
import type { RunProviders } from '../../lib/providers';

export function deleteProvider(run: RunProviders) {
  return defineCommand({
    meta: { description: 'Soft-delete a provider and retain its API key' },
    args: { ...common, id, confirm },
    run: ({ args, rawArgs }) => {
      if (!isConfirmed(rawArgs, args.json, 'delete a provider')) {
        return;
      }
      return run(args, (client) => client.delete(parseId(args.id)));
    },
  });
}

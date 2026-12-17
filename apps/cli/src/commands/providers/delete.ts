import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { failure } from '../../lib/output';
import { id, parseId } from '../../lib/providers';
import type { RunProviders } from '../../lib/providers';

export function deleteProvider(run: RunProviders) {
  return defineCommand({
    meta: { description: 'Soft-delete a provider and retain its encrypted API key' },
    args: { ...common, id, confirm: { type: 'boolean', description: 'Confirm provider deletion' } },
    run: ({ args }) => {
      if (args.confirm !== true) {
        failure(new Error('Pass --confirm to delete a provider'), args.json, 'CONFIRMATION_REQUIRED');
        return;
      }
      return run(args, (client) => client.delete(parseId(args.id)));
    },
  });
}

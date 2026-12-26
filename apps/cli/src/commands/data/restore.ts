import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { archiveFile, readBackup } from '../../lib/data';
import type { RunData } from '../../lib/data';
import { failure } from '../../lib/output';

export function restore(run: RunData) {
  return defineCommand({
    meta: { name: 'restore', description: 'Replace all current Foundry data with a backup' },
    args: { ...common, file: archiveFile, confirm: { type: 'boolean', description: 'Confirm full replacement' } },
    run: ({ args }) => {
      if (args.confirm !== true) {
        failure(new Error('Pass --confirm to replace all Foundry data'), args.json, 'CONFIRMATION_REQUIRED');
        return;
      }
      return run(args, async (client, password) => {
        const archive = await readBackup(args.file);
        const { revision } = await client.inspect({ archive, password });
        return client.restore({ archive, password, revision });
      });
    },
  });
}

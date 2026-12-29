import { defineCommand } from 'citty';
import { common, confirm, isConfirmed } from '../../lib/args';
import { archiveFile, readBackup } from '../../lib/data';
import type { RunData } from '../../lib/data';

export function restore(run: RunData) {
  return defineCommand({
    meta: { name: 'restore', description: 'Replace all current Foundry data with a backup' },
    args: { ...common, file: archiveFile, confirm },
    run: ({ args, rawArgs }) => {
      if (!isConfirmed(rawArgs, args.json, 'replace all Foundry data')) {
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

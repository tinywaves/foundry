import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import { archiveFile, readBackup } from '../../lib/data';
import type { RunData } from '../../lib/data';

export function inspect(run: RunData) {
  return defineCommand({
    meta: { name: 'inspect', description: 'Verify a backup and compare it with current data' },
    args: { ...common, file: archiveFile },
    run: ({ args }) => run(args, async (client, password) => client.inspect({ archive: await readBackup(args.file), password })),
  });
}

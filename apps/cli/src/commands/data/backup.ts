import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { backupFilename } from '@foundry/contracts';
import { defineCommand } from 'citty';
import { common } from '../../lib/args';
import type { RunData } from '../../lib/data';

export function backup(run: RunData) {
  return defineCommand({
    meta: { name: 'backup', description: 'Save all Foundry data to a new encrypted backup file' },
    args: { ...common, file: { type: 'string', description: 'Output file (default: a timestamped .foundry file)' } },
    run: ({ args }) => run(args, async (client, password) => {
      const { archive, ...metadata } = await client.create(password);
      const file = path.resolve(args.file ?? backupFilename(metadata.createdAt));
      await writeFile(file, archive, { flag: 'wx', mode: 0o600, flush: true });
      return { file, ...metadata };
    }, true),
  });
}

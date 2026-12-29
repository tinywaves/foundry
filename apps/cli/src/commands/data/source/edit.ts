import { cloudflareD1Name } from '@foundry/contracts';
import { defineCommand } from 'citty';
import { common } from '../../../lib/args';
import { id, file } from '../../../lib/sources';
import type { RunSource } from '../../../lib/sources';

export function edit(run: RunSource) {
  return defineCommand({
    meta: { name: 'edit', description: `Rename Local SQLite or update a ${cloudflareD1Name} connection` },
    args: {
      ...common,
      id,
      file: { ...file, description: 'JSON with name and optional accountId, databaseId and apiToken, or - for stdin' },
    },
    run: ({ args }) => run('edit', args),
  });
}

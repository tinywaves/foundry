import { cloudflareD1Name } from '@foundry/contracts';
import { defineCommand } from 'citty';
import { common } from '../../../lib/args';
import { file } from '../../../lib/sources';
import type { RunSource } from '../../../lib/sources';

export function d1Databases(run: RunSource) {
  return defineCommand({
    meta: { name: 'd1-databases', description: `List ${cloudflareD1Name} IDs and names without saving a connection` },
    args: { ...common, file: { ...file, description: 'JSON file with accountId and apiToken, or - for stdin' } },
    run: ({ args }) => run('d1-databases', args),
  });
}

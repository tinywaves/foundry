import { cloudflareD1Name } from '@foundry/contracts';
import { defineCommand } from 'citty';
import { common } from '../../../lib/args';
import { file } from '../../../lib/sources';
import type { RunSource } from '../../../lib/sources';

export function add(run: RunSource) {
  return defineCommand({
    meta: { name: 'add', description: `Connect a dedicated ${cloudflareD1Name} without switching` },
    args: { ...common, file },
    run: ({ args }) => run('add', args),
  });
}

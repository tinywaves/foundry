import { defineCommand } from 'citty';
import { common } from '../../../lib/args';
import type { RunSource } from '../../../lib/sources';

export function list(run: RunSource) {
  return defineCommand({
    meta: { name: 'list', description: 'List saved connections and the active data source' },
    args: common,
    run: ({ args }) => run('list', args),
  });
}

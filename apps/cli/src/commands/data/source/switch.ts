import { defineCommand } from 'citty';
import { common } from '../../../lib/args';
import { id } from '../../../lib/sources';
import type { RunSource } from '../../../lib/sources';

export function switchSource(run: RunSource) {
  return defineCommand({
    meta: { name: 'switch', description: 'Use this data source without copying data' },
    args: { ...common, id },
    run: ({ args }) => run('switch', args),
  });
}

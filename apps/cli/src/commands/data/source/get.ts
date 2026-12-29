import { defineCommand } from 'citty';
import { common } from '../../../lib/args';
import { id } from '../../../lib/sources';
import type { RunSource } from '../../../lib/sources';

export function get(run: RunSource) {
  return defineCommand({
    meta: { name: 'get', description: 'Read one connection including its saved API token, if present' },
    args: { ...common, id },
    run: ({ args }) => run('get', args),
  });
}

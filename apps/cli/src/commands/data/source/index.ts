import { defineCommand } from 'citty';
import { sourceRunner } from '../../../lib/sources';
import { list } from './list';
import { get } from './get';
import { d1Databases } from './d1-databases';
import { add } from './add';
import { edit } from './edit';
import { test } from './test';
import { switchSource } from './switch';
import { remove } from './remove';
import { repair } from './repair';

export function source(entry?: URL) {
  const run = sourceRunner(entry);
  return defineCommand({
    meta: { name: 'source', description: 'Manage data sources' },
    subCommands: {
      'list': list(run),
      'get': get(run),
      'd1-databases': d1Databases(run),
      'add': add(run),
      'edit': edit(run),
      'test': test(run),
      'switch': switchSource(run),
      'remove': remove(run),
      'repair': repair(run),
    },
  });
}

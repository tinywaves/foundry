import { defineCommand } from 'citty';
import { dataRunner } from '../../lib/data';
import { backup } from './backup';
import { inspect } from './inspect';
import { source } from './source';
import { restore } from './restore';

export function data(entry?: URL) {
  const run = dataRunner(entry);
  return defineCommand({
    meta: { name: 'data', description: 'Manage connections and back up or restore the active data source.' },
    subCommands: {
      source: source(entry),
      backup: backup(run),
      inspect: inspect(run),
      restore: restore(run),
    },
  });
}

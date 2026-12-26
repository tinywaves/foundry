import { defineCommand } from 'citty';
import { dataRunner } from '../../lib/data';
import { backup } from './backup';
import { inspect } from './inspect';
import { restore } from './restore';

export function data(entry?: URL) {
  const run = dataRunner(entry);
  return defineCommand({
    meta: { name: 'data', description: 'Back up or restore all Foundry data. Enter the password at the prompt or via stdin.' },
    subCommands: {
      backup: backup(run),
      inspect: inspect(run),
      restore: restore(run),
    },
  });
}

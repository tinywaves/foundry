import { defineCommand } from 'citty';
import { settingsRunner } from '../../lib/settings';
import { list } from './list';
import { fonts } from './fonts';
import { get } from './get';
import { set } from './set';
import { reset } from './reset';

export function settings(entry?: URL) {
  const run = settingsRunner(entry);
  return defineCommand({
    meta: { description: 'Read and change Foundry settings' },
    subCommands: {
      list: list(run),
      fonts: fonts(run),
      get: get(run),
      set: set(run),
      reset: reset(run),
    },
  });
}

import { defineCommand } from 'citty';
import { providersRunner } from '../../lib/providers';
import { add } from './add';
import { deleteProvider } from './delete';
import { edit } from './edit';
import { setEnabled } from './enabled';
import { list } from './list';
import { get } from './get';
import { models } from './models';

export function providers(entry?: URL) {
  const run = providersRunner(entry);
  return defineCommand({
    meta: { description: 'Manage Foundry model providers' },
    subCommands: {
      list: list(run),
      get: get(run),
      add: add(run),
      edit: edit(run),
      enable: setEnabled(run, true),
      disable: setEnabled(run, false),
      delete: deleteProvider(run),
      models: models(run),
    },
  });
}

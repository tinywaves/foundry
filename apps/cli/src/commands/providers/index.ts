import { defineCommand } from 'citty';
import { providersRunner } from '../../lib/providers';
import { add } from './add';
import { edit } from './edit';
import { list } from './list';
import { get } from './get';
import { models } from './models';

export function providers(entry?: URL) {
  const run = providersRunner(entry);
  return defineCommand({
    meta: { description: 'Manage Foundry model providers' },
    subCommands: { list: list(run), get: get(run), add: add(run), edit: edit(run), models: models(run) },
  });
}

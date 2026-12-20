import { defineCommand } from 'citty';
import { info } from './info';

export const server = defineCommand({
  meta: { description: 'Inspect a running Foundry server' },
  subCommands: { info },
});

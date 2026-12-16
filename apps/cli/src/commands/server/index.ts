import { defineCommand } from 'citty';
import { info } from './info';
import { logs } from './logs';

export const server = defineCommand({
  meta: { description: 'Inspect a running Foundry server' },
  subCommands: { info, logs },
});

import process from 'node:process';
import { defineCommand, runCommand, runMain } from 'citty';
import { version } from '../../../package.json';
import { failure } from './lib/output';
import { manifest, settingSchema } from './lib/discovery';
import { open } from './commands/open';
import { pick } from './commands/pick';
import { providers } from './commands/providers';
import { ping } from './commands/ping';
import { server } from './commands/server';
import { web } from './commands/web';
import { settings } from './commands/settings';

export async function runCli(startWeb: (url: string) => Promise<string>, devEntry?: URL) {
  const subCommands = { web: web(startWeb), ping, open, pick, providers: providers(devEntry), server, settings: settings(devEntry) };
  const args = process.argv.slice(2);
  if (args.includes('--llms')) {
    console.log(JSON.stringify(manifest));
    return;
  }
  if (args[0] === 'settings' && args.includes('--schema')) {
    console.log(JSON.stringify(settingSchema()));
    return;
  }
  const command = defineCommand({
    meta: {
      name: 'foundry',
      version,
      description: 'Manage a local Foundry workspace',
    },
    subCommands,
  });
  if (!args.includes('--json') || args.includes('--help') || args.includes('-h')) {
    return runMain(command);
  }
  try {
    await runCommand(command, { rawArgs: args });
  } catch (error) {
    failure(error, true, 'INVALID_COMMAND');
  }
}

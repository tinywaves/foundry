import {
  defineCommand,
  showUsage,
} from 'citty';
import type { CommandDef } from 'citty';
import packageJson from '../../package.json' with { type: 'json' };
import { agentsCommand } from './commands/agents';
import { instructionsCommand } from './commands/instructions';
import { settingsCommand } from './commands/settings';
import { skillsCommand } from './commands/skills';
import { webCommand } from './commands/web';

export function createFoundryCommand(): CommandDef {
  let command!: CommandDef;

  const help = defineCommand({
    meta: {
      name: 'help',
      description: 'Show Foundry CLI help',
      hidden: true,
    },
    async run() {
      await showUsage(command);
    },
  });

  command = defineCommand({
    meta: {
      name: 'foundry',
      version: packageJson.version,
      description: 'Manage Foundry settings, instructions, and skills or start the Web UI',
    },
    default: 'help',
    subCommands: {
      help,
      web: webCommand,
      settings: settingsCommand,
      instructions: instructionsCommand,
      agents: agentsCommand,
      skills: skillsCommand,
    },
  });

  return command;
}

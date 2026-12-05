import { defineCommand } from 'citty';
import type { Agent } from '@dhzh/foundry-shared';

import { agentRegistry } from '../../agents/registry';
import { SkillAgentNotFoundError } from '../../agents/skill-links';
import { runCliAction } from '../shared';

const agentIds = agentRegistry.supporting('skills').map(({ id }) => id).join(', ');
const agentArgument = {
  type: 'positional',
  description: `Agent ID with Skills support: ${agentIds}`,
  required: true,
} as const;

function assignmentCommand(isAssigned: boolean) {
  const name = isAssigned ? 'assign' : 'unassign';
  return defineCommand({
    meta: {
      name,
      description: isAssigned
        ? 'Save one assignment and replace its same-name agent entry with a symlink; preserve other assignments'
        : 'Remove one saved assignment and its same-name agent symlink; missing links or sources succeed',
    },
    args: {
      agent: agentArgument,
      skill: { type: 'string', description: isAssigned ? 'Existing skill name' : 'Skill name to remove, even if its source is missing', required: true },
    },
    run({ args }) {
      return runCliAction(({ skillsService }) => skillsService.setAssignment(args.skill, args.agent, isAssigned));
    },
  });
}

export const agentSkillsCommand = defineCommand({
  meta: { name: 'skills', description: 'Inspect installed skills, saved assignments, or change assignments' },
  subCommands: {
    'list': defineCommand({
      meta: { name: 'list', description: 'List agents, skill directories, and saved skill names as JSON' },
      args: {
        agent: { ...agentArgument, required: false },
      },
      run({ args }) {
        return runCliAction(({ skillsService }) => {
          const assignments = skillsService.assignments();
          if (args.agent !== undefined && assignments.agents.every(({ id }) => id !== args.agent)) {
            throw new SkillAgentNotFoundError(args.agent);
          }
          return assignments.agents
            .filter(({ id }) => args.agent === undefined || id === args.agent)
            .map((agent) => ({
              ...agent,
              skillNames: assignments.skills.filter(({ agentIds: assignedIds }) => assignedIds.includes(agent.id)).map(({ name }) => name),
            }));
        });
      },
    }),
    'installed': defineCommand({
      meta: { name: 'installed', description: 'List skills physically installed in agent skill directories as JSON' },
      args: {
        agent: { ...agentArgument, required: false },
      },
      run({ args }) {
        return runCliAction(({ agentsService }) => {
          const agents = agentsService.list()
            .map((agent) => {
              const directory = agent.capabilities.skills?.directory;
              return directory ? { agent, directory } : null;
            })
            .filter((entry): entry is { agent: Agent; directory: string } => entry !== null);
          if (args.agent !== undefined && agents.every(({ agent }) => agent.id !== args.agent)) {
            throw new SkillAgentNotFoundError(args.agent);
          }
          return agents
            .filter(({ agent }) => args.agent === undefined || agent.id === args.agent)
            .map(({ agent, directory }) => ({
              id: agent.id,
              name: agent.name,
              icon: agent.icon,
              directory,
              skills: agentsService.listInstalledSkills(agent.id),
            }));
        });
      },
    }),
    'bring-in': defineCommand({
      meta: {
        name: 'bring-in',
        description: 'Copy an installed skill into Foundry if needed, then replace the agent entry with a Foundry symlink',
      },
      args: {
        agent: agentArgument,
        skill: {
          type: 'string',
          description: 'Installed skill directory name',
          required: true,
        },
      },
      run({ args }) {
        return runCliAction(({ skillsService }) => skillsService.bringIn(args.agent, args.skill));
      },
    }),
    'delete': defineCommand({
      meta: {
        name: 'delete',
        description: 'Delete an installed skill entry: unlink a symbolic link or delete an ordinary file or folder; a Foundry-managed link also clears its saved assignment',
      },
      args: {
        agent: agentArgument,
        skill: {
          type: 'string',
          description: 'Installed skill directory name',
          required: true,
        },
      },
      run({ args }) {
        return runCliAction(({ skillsService }) => skillsService.deleteInstalled(args.agent, args.skill));
      },
    }),
    'assign': assignmentCommand(true),
    'unassign': assignmentCommand(false),
  },
});

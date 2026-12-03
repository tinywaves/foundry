import { defineCommand } from 'citty';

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
        ? 'Assign one skill and create or repair its agent symlink; preserve other assignments'
        : 'Unassign one skill and unlink its matching agent entry; preserve other assignments',
    },
    args: {
      agent: agentArgument,
      skill: { type: 'string', description: 'Existing skill name', required: true },
    },
    run({ args }) {
      return runCliAction(({ skillsService }) => skillsService.setAssignment(args.skill, args.agent, isAssigned));
    },
  });
}

export const agentSkillsCommand = defineCommand({
  meta: { name: 'skills', description: 'Inspect, assign, or unassign skills through registered agent symlinks' },
  subCommands: {
    list: defineCommand({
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
    assign: assignmentCommand(true),
    unassign: assignmentCommand(false),
  },
});

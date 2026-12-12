import { defineCommand } from 'citty';
import { getAgentSkillBringInBlockReason } from '@dhzh/foundry-shared';
import type {
  Agent,
  AgentSkillSummary,
  DeleteAgentSkillResult,
  Skill,
} from '@dhzh/foundry-shared';

import { agentRegistry } from '../../agents/registry';
import { SkillAgentNotFoundError } from '../../agents/skill-links';
import { SkillNotFoundError } from '../../features/skills/contracts';
import {
  CliInputError,
  parseCommaSeparated,
  runCliAction,
  runCliBatch,
} from '../shared';
import type { CliSession } from '../shared';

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

function requireInstalledSkills(
  { agentsService }: Pick<CliSession, 'agentsService'>,
  agentId: string,
): AgentSkillSummary[] {
  if (agentsService.list().every(({ id, capabilities }) => id !== agentId || !capabilities.skills)) {
    throw new SkillAgentNotFoundError(agentId);
  }
  return agentsService.listInstalledSkills(agentId);
}

function installedBatchNames(
  installed: AgentSkillSummary[],
  args: { skills?: string; all?: boolean },
  isIncluded: (skill: AgentSkillSummary) => boolean,
): string[] {
  if (args.all && args.skills !== undefined) {
    throw new CliInputError('BATCH_SELECTION_INVALID', 'Use either --skills or --all');
  }
  if (args.all) {
    return installed.filter((skill) => isIncluded(skill)).map(({ directoryName }) => directoryName);
  }
  if (args.skills === undefined) {
    throw new CliInputError('BATCH_SELECTION_INVALID', 'Provide --skills or --all');
  }
  return parseCommaSeparated(args.skills, 'installed skill directory name');
}

function installedBatchCommand(operation: 'bring-in' | 'delete') {
  const isBringIn = operation === 'bring-in';
  return defineCommand({
    meta: {
      name: operation,
      description: isBringIn
        ? 'Bring multiple installed skills into Foundry and replace their agent entries with symlinks'
        : 'Delete multiple installed skill entries; symbolic links are unlinked and ordinary entries are removed',
    },
    args: {
      agent: agentArgument,
      skills: {
        type: 'string',
        alias: 'skill',
        description: 'Comma-separated installed skill directory names',
        valueHint: 'a,b',
        required: false,
      },
      all: {
        type: 'boolean',
        description: isBringIn
          ? 'Process every installed skill that can be brought in'
          : 'Process every installed skill in the selected agent directory',
        required: false,
      },
    },
    run({ args }) {
      return runCliAction((session) => {
        const installed = requireInstalledSkills(session, args.agent);
        const names = installedBatchNames(
          installed,
          args,
          isBringIn ? (skill) => getAgentSkillBringInBlockReason(skill) === undefined : () => true,
        );
        return runCliBatch<Skill | DeleteAgentSkillResult>(names.map((name) => ({
          name,
          agentId: args.agent,
          run: () => (isBringIn
            ? session.skillsService.bringIn(args.agent, name)
            : session.skillsService.deleteInstalled(args.agent, name)),
        })));
      });
    },
  });
}

function batchAssignmentCommand(isAssigned: boolean) {
  const name = isAssigned ? 'assign' : 'unassign';
  return defineCommand({
    meta: {
      name,
      description: isAssigned
        ? 'Save assignments for multiple skills and agents, replacing same-name agent entries with symlinks'
        : 'Remove assignments for multiple skills and agents, unlinking same-name agent entries',
    },
    args: {
      skills: {
        type: 'string',
        alias: 'skill',
        description: 'Comma-separated skill names',
        valueHint: 'a,b',
        required: true,
      },
      agents: {
        type: 'string',
        description: `Comma-separated agent IDs with Skills support: ${agentIds}`,
        valueHint: agentIds.replaceAll(', ', ','),
        required: true,
      },
    },
    run({ args }) {
      return runCliAction(({ skillsService }) => {
        const skillNames = parseCommaSeparated(args.skills, 'skill name');
        const selectedAgentIds = parseCommaSeparated(args.agents, 'agent ID');
        const supportedAgentIds = new Set(skillsService.assignments().agents.map(({ id }) => id));
        const unknownAgentId = selectedAgentIds.find((id) => !supportedAgentIds.has(id));
        if (unknownAgentId) {
          throw new SkillAgentNotFoundError(unknownAgentId);
        }
        return runCliBatch(skillNames.flatMap((skillName) => selectedAgentIds.map((agentId) => ({
          name: skillName,
          agentId,
          run: () => skillsService.setAssignment(skillName, agentId, isAssigned),
        }))));
      });
    },
  });
}

export const agentSkillsCommand = defineCommand({
  meta: { name: 'skills', description: 'Inspect installed skills, open origins, or change assignments' },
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
    'open': defineCommand({
      meta: { name: 'open', description: 'Open the direct target of a symbolic-link installed skill' },
      args: {
        agent: agentArgument,
        skill: {
          type: 'string',
          description: 'Installed skill directory name',
          required: true,
        },
      },
      run({ args }) {
        return runCliAction((session) => {
          const installed = requireInstalledSkills(session, args.agent)
            .find(({ directoryName }) => directoryName === args.skill);
          if (!installed) {
            throw new SkillNotFoundError(args.skill);
          }
          if (!installed.originPath) {
            throw new CliInputError(
              'SKILL_ORIGIN_NOT_FOUND',
              'Installed skill has no symbolic-link origin',
            );
          }
          return {
            agentId: args.agent,
            directoryName: args.skill,
            ...session.openPathService.open(installed.originPath),
          };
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
    'batch': defineCommand({
      meta: { name: 'batch', description: 'Apply an operation to multiple installed or library skills' },
      subCommands: {
        'bring-in': installedBatchCommand('bring-in'),
        'delete': installedBatchCommand('delete'),
        'assign': batchAssignmentCommand(true),
        'unassign': batchAssignmentCommand(false),
      },
    }),
  },
});

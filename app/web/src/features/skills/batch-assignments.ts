import type { SkillAssignment } from '@dhzh/foundry-shared';

export interface BatchAssignmentChange {
  name: string;
  agentId: string;
  isAssigned: boolean;
}

export function batchAssignmentChanges(
  skills: SkillAssignment[],
  names: string[],
  agentIds: string[],
  isAssigned: boolean,
): BatchAssignmentChange[] {
  return agentIds.flatMap((agentId) => names
    .filter((name) => (skills.find((skill) => skill.name === name)?.agentIds.includes(agentId) ?? false) !== isAssigned)
    .map((name) => ({ name, agentId, isAssigned })));
}

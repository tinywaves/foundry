export const SKILL_NAME_MAX_LENGTH = 64;
export const SKILL_DESCRIPTION_MAX_LENGTH = 1024;
export const SKILL_NAME_PATTERN = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;

export function normalizeSkillName(name: string): string {
  return name.trim().normalize('NFKC');
}

export function isValidSkillName(name: string): boolean {
  const normalized = normalizeSkillName(name);
  // The Agent Skills reference counts Unicode code points, not grapheme clusters.
  // eslint-disable-next-line @typescript-eslint/no-misused-spread
  return [...normalized].length <= SKILL_NAME_MAX_LENGTH
    && normalized === normalized.toLowerCase()
    && SKILL_NAME_PATTERN.test(normalized);
}

export interface CreateSkillInput {
  name: string;
  description: string;
}

export interface Skill extends CreateSkillInput {
  content: string;
}

export interface SkillAgent {
  id: string;
  name: string;
  icon: string;
  directory: string;
}

export interface SkillAssignment {
  name: string;
  agentIds: string[];
}

export interface SkillAssignments {
  agents: SkillAgent[];
  skills: SkillAssignment[];
}

export interface UpdateSkillAssignmentInput {
  assigned: boolean;
}

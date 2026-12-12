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

export const SKILL_FILE_MAX_BYTES = 2 * 1024 * 1024;
export const SKILL_IMPORT_MAX_BYTES = 32 * 1024 * 1024;
export const SKILL_IMPORT_MAX_ENTRIES = 5000;

export interface ImportSkillInput {
  path: string;
}

export interface ImportSkillUrlInput {
  url: string;
}

export interface ImportSkillsResult {
  imported: Skill[];
  skipped: Array<{ source: string; code: string; message: string }>;
}

export function isSkillEntryPath(value: string): boolean {
  return value.length > 0 && value.length <= 1024 && value.split('/').every((segment) =>
    segment.length > 0 && segment.length <= 255 && segment !== '.' && segment !== '..'
    && !(/[\\<>:"|?*]/u).test(segment) && !(/\p{Cc}/u).test(segment) && !(/[. ]$/u).test(segment)
    && !(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/iu).test(segment));
}

export type SkillFileNode = { path: string; content: string | null; children?: never }
  | { path: string; children: SkillFileNode[]; content?: never };

export interface SkillDetail extends Skill {
  files: SkillFileNode[];
}

export interface SaveSkillFilesInput {
  files: SkillFileNode[];
}

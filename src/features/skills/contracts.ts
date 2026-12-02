import {
  SKILL_DESCRIPTION_MAX_LENGTH,
  isValidSkillName,
  normalizeSkillName,
} from '@dhzh/foundry-shared';
import type { CreateSkillInput, UpdateSkillAssignmentInput } from '@dhzh/foundry-shared';

export class SkillInputError extends Error {
  readonly code = 'INVALID_SKILL_INPUT';
}

export function parseUpdateSkillAssignmentInput(value: unknown): UpdateSkillAssignmentInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || !('assigned' in value) || typeof value.assigned !== 'boolean') {
    throw new SkillInputError('assigned must be a boolean');
  }
  return { assigned: value.assigned };
}

export class SkillNotFoundError extends Error {
  readonly code = 'SKILL_NOT_FOUND';

  constructor(name: string) {
    super(`Skill not found: ${name}`);
  }
}

export class SkillNameConflictError extends Error {
  readonly code = 'SKILL_NAME_CONFLICT';

  constructor(name: string) {
    super(`A skill directory named ${name} already exists`);
  }
}

export function isSkillName(name: string): boolean {
  return name === name.trim() && isValidSkillName(name);
}

export function parseCreateSkillInput(value: unknown): CreateSkillInput {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new SkillInputError('Skill input must be an object');
  }
  if (!('name' in value) || typeof value.name !== 'string') {
    throw new SkillInputError('name is required');
  }
  const name = normalizeSkillName(value.name);
  if (!isSkillName(name)) {
    throw new SkillInputError('name must be 1–64 lowercase letters, digits, or single hyphens between words');
  }
  if (!('description' in value) || typeof value.description !== 'string') {
    throw new SkillInputError('description is required');
  }
  const description = value.description.trim();
  if (!description || description.length > SKILL_DESCRIPTION_MAX_LENGTH) {
    throw new SkillInputError('description must be 1–1024 characters');
  }
  return { name, description };
}

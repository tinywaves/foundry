import { Buffer } from 'node:buffer';
import {
  SKILL_DESCRIPTION_MAX_LENGTH,
  isValidSkillName,
  normalizeSkillName,
  isSkillEntryPath,
  SKILL_FILE_MAX_BYTES,
} from '@dhzh/foundry-shared';
import type { CreateSkillInput, SaveSkillFilesInput, SkillFileNode, UpdateSkillAssignmentInput } from '@dhzh/foundry-shared';

export class SkillInputError extends Error {
  readonly code = 'INVALID_SKILL_INPUT';
}

export class SkillFileError extends Error {
  constructor(readonly code: string, message: string, readonly status: 400 | 404 | 409 | 413 | 415) {
    super(message);
  }
}

export function parseSkillFilePath(value: unknown): string {
  if (typeof value !== 'string' || !isSkillEntryPath(value)) {
    throw new SkillFileError('INVALID_SKILL_FILE_PATH', 'Use a relative path within this skill', 400);
  }
  return value;
}

export function parseSaveSkillFilesInput(value: unknown): SaveSkillFilesInput {
  if (!value || typeof value !== 'object' || !('files' in value) || !Array.isArray(value.files)) {
    throw new SkillInputError('files must be an array');
  }
  const seen = new Set<string>();
  let bytes = 0;
  const parse = (entries: unknown[], parent: string, depth: number): SkillFileNode[] => {
    if (depth > 32) {
      throw new SkillInputError('File tree is too deep');
    }
    return entries.map((entry) => {
      if (!entry || typeof entry !== 'object' || !('path' in entry)) {
        throw new SkillInputError('Invalid file entry');
      }
      const file = parseSkillFilePath(entry.path);
      if (seen.has(file) || file.split('/').slice(0, -1).join('/') !== parent || seen.size >= 5000) {
        throw new SkillInputError('Invalid, duplicate, or misplaced file path');
      }
      seen.add(file);
      if ('children' in entry) {
        if (!Array.isArray(entry.children) || 'content' in entry) {
          throw new SkillInputError('Invalid directory entry');
        }
        return { path: file, children: parse(entry.children, file, depth + 1) };
      }
      if (!('content' in entry) || (typeof entry.content !== 'string' && entry.content !== null)) {
        throw new SkillInputError('File content must be text or null for an uneditable existing file');
      }
      if (entry.content !== null) {
        validateSkillFileContent(entry.content);
        bytes += Buffer.byteLength(entry.content, 'utf8');
        if (bytes > 16 * 1024 * 1024) {
          throw new SkillInputError('Skill text exceeds 16 MiB');
        }
      }
      return { path: file, content: entry.content };
    });
  };
  const files = parse(value.files, '', 0);
  if (files.every((file) => !(file.path === 'SKILL.md' && typeof file.content === 'string'))) {
    throw new SkillFileError('SKILL_ENTRY_REQUIRED', 'SKILL.md is required', 409);
  }
  return { files };
}

export function validateSkillFileContent(content: string): void {
  if (Buffer.byteLength(content, 'utf8') > SKILL_FILE_MAX_BYTES) {
    throw new SkillFileError('SKILL_FILE_TOO_LARGE', 'Text files must be at most 2 MiB', 413);
  }
  if (content.includes('\0')) {
    throw new SkillFileError('SKILL_FILE_NOT_TEXT', 'Binary files cannot be edited as text', 415);
  }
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

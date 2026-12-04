import { Buffer } from 'node:buffer';
import path from 'node:path';
import {
  SKILL_DESCRIPTION_MAX_LENGTH,
  isValidSkillName,
  normalizeSkillName,
  isSkillEntryPath,
  SKILL_FILE_MAX_BYTES,
  SKILL_IMPORT_MAX_BYTES,
  SKILL_IMPORT_MAX_ENTRIES,
} from '@dhzh/foundry-shared';
import { parse } from 'yaml';
import type {
  ImportSkillInput,
  ImportSkillUrlInput,
  Skill,
  CreateSkillInput,
  SaveSkillFilesInput,
  SkillFileNode,
  UpdateSkillAssignmentInput,
} from '@dhzh/foundry-shared';
import type { StorageTreeEntry } from '../../storage/store';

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

export type SkillImportErrorCode
  = | 'SKILL_IMPORT_INVALID_SOURCE'
    | 'SKILL_IMPORT_SYMLINK_SOURCE'
    | 'SKILL_IMPORT_MISSING_SKILL_MD'
    | 'SKILL_IMPORT_INVALID_METADATA'
    | 'SKILL_IMPORT_INVALID_PATH'
    | 'SKILL_IMPORT_DUPLICATE_PATH'
    | 'SKILL_IMPORT_INVALID_ENCODING'
    | 'SKILL_IMPORT_UNSUPPORTED_ENTRIES'
    | 'SKILL_IMPORT_TOO_MANY_ENTRIES'
    | 'SKILL_IMPORT_SKILL_MD_TOO_LARGE'
    | 'SKILL_IMPORT_INVALID_ARCHIVE'
    | 'SKILL_IMPORT_NO_SKILLS';

export function invalidSkillImport(code: SkillImportErrorCode, message: string): never {
  throw new SkillFileError(code, message, 400);
}

export function parseImportSkillInput(value: unknown): ImportSkillInput {
  if (!value || typeof value !== 'object' || !('path' in value) || typeof value.path !== 'string'
    || !path.isAbsolute(value.path) || value.path.includes('\0')) {
    invalidSkillImport('SKILL_IMPORT_INVALID_SOURCE', 'path must be an absolute local filesystem path');
  }
  return { path: value.path };
}

export function parseImportSkillUrlInput(value: unknown): ImportSkillUrlInput {
  if (!value || typeof value !== 'object' || !('url' in value) || typeof value.url !== 'string') {
    throw new SkillFileError('SKILL_IMPORT_INVALID_URL', 'Enter an HTTP or HTTPS file URL', 400);
  }
  return { url: parseSkillUrl(value.url).href };
}

export function parseSkillUrl(value: string, base?: URL): URL {
  try {
    const url = new URL(value.trim(), base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      throw new Error('Invalid URL');
    }
    return url;
  } catch {
    throw new SkillFileError('SKILL_IMPORT_INVALID_URL', 'Use an HTTP or HTTPS file URL without embedded credentials', 400);
  }
}

export function validateLocalSkill(value: unknown): { skill: Skill; entries: StorageTreeEntry[] } {
  if (!value || typeof value !== 'object' || !('entries' in value) || !Array.isArray(value.entries)
    || value.entries.length === 0) {
    invalidSkillImport('SKILL_IMPORT_MISSING_SKILL_MD', 'Select one skill containing SKILL.md');
  }
  if (value.entries.length > SKILL_IMPORT_MAX_ENTRIES) {
    invalidSkillImport('SKILL_IMPORT_TOO_MANY_ENTRIES', 'The skill contains too many entries');
  }
  const paths = new Map<string, string | null>();
  const foldedPaths = new Set<string>();
  let size = 0;
  const entries = value.entries.map((entry: unknown): StorageTreeEntry => {
    if (!entry || typeof entry !== 'object' || !('path' in entry) || typeof entry.path !== 'string'
      || !isSkillEntryPath(entry.path) || entry.path.split('/').length > 32
      || !('contents' in entry) || (entry.contents !== null && typeof entry.contents !== 'string')) {
      invalidSkillImport('SKILL_IMPORT_INVALID_PATH', 'The skill contains an invalid path or file');
    }
    const folded = entry.path.normalize('NFKC').toLowerCase();
    if (foldedPaths.has(folded)) {
      invalidSkillImport('SKILL_IMPORT_DUPLICATE_PATH', 'The skill contains duplicate paths');
    }
    foldedPaths.add(folded);
    if (entry.contents !== null) {
      if (entry.contents.length > Math.ceil(SKILL_IMPORT_MAX_BYTES / 3) * 4
        || Buffer.from(entry.contents, 'base64').toString('base64') !== entry.contents) {
        invalidSkillImport('SKILL_IMPORT_INVALID_ENCODING', 'Invalid file encoding');
      }
      size += Buffer.from(entry.contents, 'base64').length;
      if (size > SKILL_IMPORT_MAX_BYTES) {
        throw new SkillFileError('SKILL_IMPORT_TOO_LARGE', 'Skills must be at most 32 MiB', 413);
      }
    }
    paths.set(folded, entry.contents);
    return { path: entry.path, contents: entry.contents };
  });
  for (const file of paths.keys()) {
    const segments = file.split('/');
    for (let length = 1; length < segments.length; length++) {
      const parent = segments.slice(0, length).join('/');
      if (paths.has(parent) && paths.get(parent) !== null) {
        invalidSkillImport('SKILL_IMPORT_INVALID_PATH', 'A file occupies a parent directory');
      }
    }
  }
  const primary = entries.find((entry) => entry.path === 'SKILL.md');
  if (primary?.contents == null) {
    invalidSkillImport('SKILL_IMPORT_MISSING_SKILL_MD', 'The skill root must contain SKILL.md');
  }
  const bytes = Buffer.from(primary.contents, 'base64');
  if (bytes.length > SKILL_FILE_MAX_BYTES) {
    throw new SkillFileError('SKILL_IMPORT_SKILL_MD_TOO_LARGE', 'SKILL.md must be at most 2 MiB', 413);
  }
  try {
    const markdown = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    const match = (/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u).exec(markdown);
    if (!match || markdown.includes('\0')) {
      invalidSkillImport('SKILL_IMPORT_INVALID_METADATA', 'SKILL.md must contain valid YAML frontmatter');
    }
    const metadata = parseCreateSkillInput(parse(match[1]));
    return { skill: { ...metadata, content: markdown.slice(match[0].length) }, entries };
  } catch {
    invalidSkillImport('SKILL_IMPORT_INVALID_METADATA', 'SKILL.md must be UTF-8 Markdown with a valid name and description in YAML frontmatter');
  }
}

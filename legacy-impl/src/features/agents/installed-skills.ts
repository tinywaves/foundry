import { readdirSync, readFileSync, readlinkSync, realpathSync, statSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import path from 'node:path';
import { isSkillEntryPath, SKILL_FILE_MAX_BYTES } from '@dhzh/foundry-shared';
import type { AgentSkillDetail, AgentSkillSummary, SkillFileNode } from '@dhzh/foundry-shared';
import { parse } from 'yaml';

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u;

export function readInstalledSkills(
  directory: string,
  managedRoot?: string,
): AgentSkillSummary[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(directory, { withFileTypes: true, encoding: 'utf8' });
  } catch (error) {
    if (isMissing(error)) {
      return [];
    }
    throw error;
  }

  const skills: AgentSkillSummary[] = [];
  for (const entry of entries) {
    const skillDirectory = path.join(directory, entry.name);
    const isSymbolicLink = entry.isSymbolicLink();
    let info;
    try {
      info = statSync(skillDirectory);
    } catch {
      continue;
    }
    if (!info.isDirectory()) {
      continue;
    }

    const metadataPath = path.join(skillDirectory, 'SKILL.md');
    let metadata;
    try {
      const metadataFile = statSync(metadataPath);
      if (!metadataFile.isFile() || metadataFile.size > SKILL_FILE_MAX_BYTES) {
        continue;
      }
      metadata = readSkillMetadata(readFileSync(metadataPath, 'utf8'));
    } catch {
      continue;
    }
    if (!metadata) {
      continue;
    }
    const originPath = isSymbolicLink ? readLinkTargetOrNull(skillDirectory) : null;
    const isManaged = isSymbolicLink && managedRoot !== undefined
      && isFoundrySkillLink(skillDirectory, managedRoot);
    skills.push({
      directoryName: entry.name,
      ...metadata,
      isManaged,
      ...(originPath !== null && { originPath }),
    });
  }

  return skills.toSorted((left, right) => left.name.localeCompare(right.name));
}

export function readInstalledSkillDetail(
  directory: string,
  directoryName: string,
  managedRoot?: string,
): AgentSkillDetail | undefined {
  if (!isSkillEntryPath(directoryName) || directoryName.includes('/')) {
    return undefined;
  }
  const skill = readInstalledSkills(directory, managedRoot)
    .find((entry) => entry.directoryName === directoryName);
  if (!skill) {
    return undefined;
  }

  const root = path.join(directory, directoryName);
  let markdown: string;
  try {
    const metadataFile = statSync(path.join(root, 'SKILL.md'));
    if (!metadataFile.isFile() || metadataFile.size > SKILL_FILE_MAX_BYTES) {
      return undefined;
    }
    markdown = readFileSync(path.join(root, 'SKILL.md'), 'utf8');
  } catch {
    return undefined;
  }
  const match = FRONTMATTER_PATTERN.exec(markdown);
  if (!match) {
    return undefined;
  }
  return {
    ...skill,
    content: markdown.slice(match[0].length),
    files: readInstalledSkillFiles(root, ''),
  };
}

export function readInstalledSkillOrigins(directory: string): string[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(directory, { withFileTypes: true, encoding: 'utf8' });
  } catch (error) {
    if (isMissing(error)) {
      return [];
    }
    throw error;
  }

  return entries
    .filter((entry) => entry.isSymbolicLink())
    .map((entry) => {
      const origin = readLinkTargetOrNull(path.join(directory, entry.name));
      return origin !== null && isDirectory(origin) ? origin : null;
    })
    .filter((origin): origin is string => origin !== null);
}

function readInstalledSkillFiles(directory: string, parent: string): SkillFileNode[] {
  let entries: Dirent[];
  try {
    entries = readdirSync(directory, { withFileTypes: true, encoding: 'utf8' });
  } catch {
    return [];
  }
  return entries.toSorted((left, right) => left.name.localeCompare(right.name))
    .flatMap((entry): SkillFileNode[] => {
      const relative = parent ? `${parent}/${entry.name}` : entry.name;
      if (!isSkillEntryPath(relative) || entry.isSymbolicLink()) {
        return [];
      }
      const filename = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return [{ path: relative, children: readInstalledSkillFiles(filename, relative) }];
      }
      if (!entry.isFile()) {
        return [];
      }
      let content: string | null = null;
      if (statSync(filename).size <= SKILL_FILE_MAX_BYTES) {
        try {
          const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(filename));
          content = text.includes('\0') ? null : text;
        } catch { /* Keep binary files opaque, matching the library editor. */ }
      }
      return [{ path: relative, content }];
    });
}

function readSkillMetadata(
  markdown: string,
): Pick<AgentSkillSummary, 'name' | 'description'> | null {
  const match = FRONTMATTER_PATTERN.exec(markdown);
  if (!match) {
    return null;
  }

  let value: unknown;
  try {
    value = parse(match[1]);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  const description = typeof record.description === 'string' ? record.description.trim() : '';
  return name && description ? { name, description } : null;
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && Reflect.get(error, 'code') === 'ENOENT';
}

function readLinkTarget(filename: string): string {
  return path.resolve(path.dirname(filename), readlinkSync(filename));
}

function readLinkTargetOrNull(filename: string): string | null {
  try {
    return readLinkTarget(filename);
  } catch {
    return null;
  }
}

function isDirectory(filename: string): boolean {
  try {
    return statSync(filename).isDirectory();
  } catch {
    return false;
  }
}

function isFoundrySkillLink(filename: string, managedRoot: string): boolean {
  try {
    return path.dirname(realpathSync(filename)) === realpathSync(managedRoot);
  } catch {
    return false;
  }
}

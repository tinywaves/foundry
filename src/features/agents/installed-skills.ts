import { readdirSync, readFileSync, statSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import path from 'node:path';
import { SKILL_FILE_MAX_BYTES } from '@dhzh/foundry-shared';
import type { AgentSkillSummary } from '@dhzh/foundry-shared';
import { parse } from 'yaml';

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u;

export function readInstalledSkills(directory: string): AgentSkillSummary[] {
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
    if (metadata) {
      skills.push({ directoryName: entry.name, ...metadata });
    }
  }

  return skills.toSorted((left, right) => left.name.localeCompare(right.name));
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

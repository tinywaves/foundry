import type { Buffer } from 'node:buffer';
import path from 'node:path';
import { parse } from 'yaml';
import type { AgentRecord, FoundrySettings } from '@dhzh/foundry-shared';

import type { BackupEntry } from '../../lib/backup/snapshot';
import { isBackupEntry } from '../../lib/backup/archive';
import { parseInstructionMarkdown } from '../instructions/repository';
import { parseCreateSkillInput } from '../skills/contracts';
import { normalizeSettings } from '../settings/contracts';
import { DataImportError, parseAgents, parseImportData } from './contracts';

export interface ImportedFiles {
  entries: BackupEntry[];
  settings: FoundrySettings;
  agents: AgentRecord[];
}

export function parseImportFiles(entries: BackupEntry[]): ImportedFiles {
  const paths = new Set<string>();
  for (const entry of entries) {
    const canonical = entry.path.replace(/\/$/u, '');
    if (!isBackupEntry(entry.path) || entry.path === 'manifest.json' || entry.path === 'data/foundry.json'
      || paths.has(canonical) || entry.path.endsWith('/') !== (entry.contents === null)) {
      throw new DataImportError('INVALID_BACKUP', 'Invalid or duplicate backup file');
    }
    paths.add(canonical);
  }
  const settingsFile = entries.find((entry) => entry.path === 'settings.json')?.contents;
  if (!settingsFile || ['instructions/', 'skill/', 'agents/'].some((root) => entries.every((entry) => entry.path !== root))) {
    throw new DataImportError('INVALID_BACKUP', 'Backup is missing required files or directories');
  }
  const instructions = entries.filter((entry) => entry.path.startsWith('instructions/') && entry.contents !== null)
    .map((entry) => parseInstructionMarkdown(decodeText(entry.contents!), path.posix.basename(entry.path)));
  const skillNames = new Set<string>();
  const skillDirectories = entries.filter((entry) => (/^skill\/[^/]+\/$/u).test(entry.path));
  for (const directory of skillDirectories) {
    const name = directory.path.split('/', 2)[1];
    const markdown = entries.find((entry) => entry.path === `${directory.path}SKILL.md`)?.contents;
    const frontmatter = markdown && (/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u).exec(decodeText(markdown));
    if (!frontmatter || parseCreateSkillInput(parse(frontmatter[1])).name !== name) {
      throw new DataImportError('INVALID_BACKUP', 'Skill name must match its directory');
    }
    skillNames.add(name);
  }
  for (const entry of entries) {
    if (entry.path.startsWith('skill/') && entry.path !== 'skill/' && !skillNames.has(entry.path.split('/', 2)[1])) {
      throw new DataImportError('INVALID_BACKUP', 'Skill source is missing SKILL.md');
    }
    const parts = entry.path.replace(/\/$/u, '').split('/');
    for (let length = 1; length < parts.length; length++) {
      const parent = `${parts.slice(0, length).join('/')}/`;
      if (entries.every((candidate) => !(candidate.path === parent && candidate.contents === null))) {
        throw new DataImportError('INVALID_BACKUP', 'Backup directory is missing');
      }
    }
  }
  const agents = entries.filter((entry) => entry.path.startsWith('agents/') && entry.contents !== null).map((entry) => {
    const agent: unknown = JSON.parse(decodeText(entry.contents!));
    if (!agent || typeof agent !== 'object' || !('id' in agent) || `${String(agent.id)}.json` !== path.posix.basename(entry.path)) {
      throw new DataImportError('INVALID_BACKUP', 'Agent ID must match its filename');
    }
    return agent;
  });
  const rawSettings: unknown = JSON.parse(decodeText(settingsFile));
  // Reuse the current instruction/reference validation and settings normalization.
  parseImportData({ settings: rawSettings, instructions, agents });
  const parsedAgents = parseAgents(agents, new Set(instructions.map(({ id }) => id)), skillNames);
  return { entries, settings: normalizeSettings(rawSettings), agents: parsedAgents };
}

function decodeText(contents: Buffer): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(contents);
}

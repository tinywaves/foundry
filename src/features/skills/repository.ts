import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse, stringify } from 'yaml';
import type { CreateSkillInput, Skill } from '@dhzh/foundry-shared';
import { normalizeSkillName } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import {
  isSkillName,
  parseCreateSkillInput,
  SkillNameConflictError,
} from './contracts';

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u;

export class SkillsRepository {
  constructor(private readonly storage: FoundryStorage) {}

  private directory(name: string): string {
    if (!isSkillName(name)) {
      throw new Error('Invalid skill directory name');
    }
    return path.join(this.storage.path, 'skill', name);
  }

  create(input: CreateSkillInput): Skill {
    return this.storage.transaction(() => {
      const directory = this.directory(input.name);
      if (existsSync(directory)) {
        throw new SkillNameConflictError(input.name);
      }
      this.storage.putTextFile(
        path.join(directory, 'SKILL.md'),
        `---\n${stringify(input).trimEnd()}\n---\n`,
      );
      return { ...input, content: '' };
    });
  }

  get(name: string): Skill | undefined {
    if (!isSkillName(name)) {
      return undefined;
    }
    return this.storage.transaction(() => {
      try {
        const markdown = readFileSync(path.join(this.directory(name), 'SKILL.md'), 'utf8');
        const match = FRONTMATTER_PATTERN.exec(markdown);
        if (!match) {
          throw new Error(`Invalid skill file: ${name}/SKILL.md`);
        }
        const metadata = parseCreateSkillInput(parse(match[1]));
        if (metadata.name !== normalizeSkillName(name)) {
          throw new Error(`Skill name does not match directory: ${name}`);
        }
        return { ...metadata, content: markdown.slice(match[0].length) };
      } catch (error) {
        if (error instanceof Error && Reflect.get(error, 'code') === 'ENOENT') {
          return;
        }
        throw error;
      }
    });
  }

  list(): Skill[] {
    return this.storage.transaction(() => {
      let names: string[];
      try {
        names = readdirSync(path.join(this.storage.path, 'skill'), { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && isSkillName(entry.name))
          .map((entry) => entry.name);
      } catch (error) {
        if (error instanceof Error && Reflect.get(error, 'code') === 'ENOENT') {
          return [];
        }
        throw error;
      }
      return names.toSorted((left, right) => left.localeCompare(right)).flatMap((name) => {
        const skill = this.get(name);
        return skill ? [skill] : [];
      });
    });
  }
}

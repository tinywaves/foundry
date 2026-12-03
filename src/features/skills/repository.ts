import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse, parseDocument, stringify } from 'yaml';
import type { CreateSkillInput, Skill } from '@dhzh/foundry-shared';
import { normalizeSkillName } from '@dhzh/foundry-shared';

import type { FoundryStorage, StorageTreeEntry } from '../../storage/store';
import { STORAGE_DIRECTORIES } from '../../storage/directories';
import {
  isSkillName,
  parseCreateSkillInput,
  SkillNameConflictError,
  SkillNotFoundError,
  SkillInputError,
} from './contracts';

const FRONTMATTER_PATTERN = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u;

export class SkillsRepository {
  constructor(private readonly storage: FoundryStorage) {}

  private directory(name: string): string {
    if (!isSkillName(name)) {
      throw new Error('Invalid skill directory name');
    }
    return path.join(this.storage.path, STORAGE_DIRECTORIES.skills, name);
  }

  private assertSourceDirectory(name: string): void {
    try {
      const entry = lstatSync(this.directory(name));
      if (!entry.isDirectory() || entry.isSymbolicLink()) {
        throw new SkillInputError('Skill source must be a directory in the Foundry library');
      }
    } catch (error) {
      if (error instanceof Error && Reflect.get(error, 'code') === 'ENOENT') {
        throw new SkillNotFoundError(name);
      }
      throw error;
    }
  }

  private assertAvailable(name: string): void {
    try {
      lstatSync(this.directory(name));
    } catch (error) {
      if (error instanceof Error && Reflect.get(error, 'code') === 'ENOENT') {
        return;
      }
      throw error;
    }
    throw new SkillNameConflictError(name);
  }

  create(input: CreateSkillInput): Skill {
    return this.storage.transaction(() => {
      const directory = this.directory(input.name);
      this.assertAvailable(input.name);
      this.storage.putTextFile(
        path.join(directory, 'SKILL.md'),
        `---\n${stringify(input).trimEnd()}\n---\n`,
      );
      return { ...input, content: '' };
    });
  }

  import(skill: Skill, entries: StorageTreeEntry[]): Skill {
    return this.storage.transaction(() => {
      this.assertAvailable(skill.name);
      for (const entry of entries) {
        const filename = path.join(this.directory(skill.name), ...entry.path.split('/'));
        if (entry.contents === null) {
          this.storage.createSkillFolder(filename);
        } else {
          this.storage.putSkillFile(filename, entry.contents);
        }
      }
      return skill;
    });
  }

  update(name: string, input: CreateSkillInput): Skill {
    return this.storage.transaction(() => {
      const skill = this.get(name);
      if (!skill) {
        throw new SkillNotFoundError(name);
      }
      this.assertSourceDirectory(name);
      const source = this.directory(name);
      const markdown = readFileSync(path.join(source, 'SKILL.md'), 'utf8');
      const match = FRONTMATTER_PATTERN.exec(markdown);
      if (!match) {
        throw new Error(`Invalid skill file: ${name}/SKILL.md`);
      }
      const document = parseDocument(match[1]);
      document.set('name', input.name);
      document.set('description', input.description);
      const destination = this.directory(input.name);
      if (name !== input.name) {
        this.assertAvailable(input.name);
        this.storage.moveSkillDirectory(source, destination);
      }
      this.storage.putTextFile(
        path.join(destination, 'SKILL.md'),
        `---\n${document.toString().trimEnd()}\n---\n${skill.content}`,
      );
      return { ...input, content: skill.content };
    });
  }

  delete(name: string): Skill {
    return this.storage.transaction(() => {
      const skill = this.get(name);
      if (!skill) {
        throw new SkillNotFoundError(name);
      }
      this.assertSourceDirectory(name);
      this.storage.removeSkillDirectory(this.directory(name));
      return skill;
    });
  }

  updateContent(name: string, content: string): Skill {
    return this.storage.transaction(() => {
      const skill = this.get(name);
      if (!skill) {
        throw new SkillNotFoundError(name);
      }
      this.assertSourceDirectory(name);
      const filename = path.join(this.directory(name), 'SKILL.md');
      if (lstatSync(filename).isSymbolicLink()) {
        throw new SkillInputError('Skill source file must not be a symbolic link');
      }
      const markdown = readFileSync(filename, 'utf8');
      const frontmatter = FRONTMATTER_PATTERN.exec(markdown)?.[0];
      if (!frontmatter) {
        throw new Error(`Invalid skill file: ${name}/SKILL.md`);
      }
      const separator = content === '' || frontmatter.endsWith('\n') ? '' : '\n';
      this.storage.putTextFile(filename, `${frontmatter}${separator}${content}`);
      return { ...skill, content };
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
        names = readdirSync(path.join(this.storage.path, STORAGE_DIRECTORIES.skills), { withFileTypes: true })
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

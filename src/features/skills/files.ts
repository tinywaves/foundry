import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { isSkillEntryPath, SKILL_FILE_MAX_BYTES } from '@dhzh/foundry-shared';
import type { SkillFileNode } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import { STORAGE_DIRECTORIES } from '../../storage/directories';
import { SkillFileError, SkillNotFoundError } from './contracts';
import type { SkillsRepository } from './repository';

function flatten(files: SkillFileNode[]): SkillFileNode[] {
  return files.flatMap((file) => (file.children ? [file, ...flatten(file.children)] : [file]));
}

export class SkillFiles {
  constructor(private readonly storage: FoundryStorage, private readonly skills: SkillsRepository) {}

  private root(name: string): string {
    if (!this.skills.get(name)) {
      throw new SkillNotFoundError(name);
    }
    const root = path.join(this.storage.path, STORAGE_DIRECTORIES.skills, name);
    if (!lstatSync(root).isDirectory() || lstatSync(root).isSymbolicLink()
      || lstatSync(path.dirname(root)).isSymbolicLink()) {
      throw new SkillFileError('INVALID_SKILL_FILE_PATH', 'Skill source must be a local directory', 400);
    }
    return root;
  }

  private assertLocal(root: string, relative: string): void {
    let filename = root;
    for (const segment of relative.split('/')) {
      filename = path.join(filename, segment);
      try {
        if (lstatSync(filename).isSymbolicLink()) {
          throw new SkillFileError('INVALID_SKILL_FILE_PATH', 'Symbolic links cannot be changed through the editor', 400);
        }
      } catch (error) {
        if (Reflect.get(new Object(error), 'code') !== 'ENOENT') {
          throw error;
        }
        return;
      }
    }
  }

  read(name: string): SkillFileNode[] {
    const root = this.root(name);
    const visit = (directory: string, parent: string): SkillFileNode[] => {
      const entries = readdirSync(directory, { withFileTypes: true });
      return entries.toSorted((a, b) => a.name.localeCompare(b.name)).flatMap((entry): SkillFileNode[] => {
        const relative = parent ? `${parent}/${entry.name}` : entry.name;
        if (!isSkillEntryPath(relative) || entry.isSymbolicLink()) {
          return [];
        }
        const filename = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          return [{ path: relative, children: visit(filename, relative) }];
        }
        if (!entry.isFile()) {
          return [];
        }
        if (relative === 'SKILL.md') {
          return [{ path: relative, content: this.skills.get(name)!.content }];
        }
        let content: string | null = null;
        if (lstatSync(filename).size <= SKILL_FILE_MAX_BYTES) {
          try {
            const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(filename));
            content = text.includes('\0') ? null : text;
          } catch { /* Keep binary files untouched in the snapshot. */ }
        }
        return [{ path: relative, content }];
      });
    };
    return visit(root, '');
  }

  replace(name: string, files: SkillFileNode[]): void {
    const root = this.root(name);
    const before = new Map(flatten(this.read(name)).map((file) => [file.path, file]));
    const after = new Map(flatten(files).map((file) => [file.path, file]));
    for (const file of after.values()) {
      this.assertLocal(root, file.path);
      if (file.content === null && before.get(file.path)?.content !== null) {
        throw new SkillFileError('SKILL_FILE_NOT_TEXT', 'Uneditable files must refer to existing unchanged files', 415);
      }
    }
    const removed: string[] = [];
    for (const file of before.values()) {
      const next = after.get(file.path);
      if ((next && Boolean(file.children) === Boolean(next.children)) || removed.some((parent) => file.path.startsWith(`${parent}/`))) {
        continue;
      }

      this.storage.removeSkillEntry(path.join(root, file.path));
      removed.push(file.path);
    }
    for (const file of after.values()) {
      const previous = before.get(file.path);
      const filename = path.join(root, file.path);
      if (file.children) {
        if (!previous?.children) {
          this.storage.createSkillFolder(filename);
        }
      } else if (file.content !== null && file.content !== previous?.content) {
        if (file.path === 'SKILL.md') {
          this.skills.updateContent(name, file.content);
        } else {
          this.storage.putTextFile(filename, file.content);
        }
      }
    }
  }
}

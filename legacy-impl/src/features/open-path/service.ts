import { statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { openPath } from '../../lib/open-path';
import { getFoundryHomePath } from '../../storage/paths';
import { getAgentDefinitions } from '../agents/definitions';
import { readInstalledSkillOrigins } from '../agents/installed-skills';
import { OpenPathError } from './contracts';

export class OpenPathService {
  constructor(
    private readonly homeDirectory = os.homedir(),
    private readonly configFolder = getFoundryHomePath(),
    private readonly opener: (target: string) => void = openPath,
    private readonly definitions = getAgentDefinitions(homeDirectory),
  ) {}

  private resolvePath(value: string): string {
    const expanded = value === '~'
      ? this.homeDirectory
      : (value.startsWith('~/') || value.startsWith('~\\')
          ? path.join(this.homeDirectory, value.slice(2))
          : value);
    if (!path.isAbsolute(expanded)) {
      throw new OpenPathError(
        'INVALID_OPEN_PATH',
        'path must be absolute or start with ~/',
        400,
      );
    }
    return path.resolve(expanded);
  }

  private allowedPaths(): Set<string> {
    const allowed = new Set([path.resolve(this.configFolder)]);
    for (const definition of this.definitions) {
      allowed.add(path.resolve(definition.filePath));
      if (!definition.skillsDirectoryPath) {
        continue;
      }
      for (const origin of readInstalledSkillOrigins(definition.skillsDirectoryPath)) {
        allowed.add(path.resolve(origin));
      }
    }
    return allowed;
  }

  open(value: string): { path: string } {
    const target = this.resolvePath(value);
    if (!this.allowedPaths().has(target)) {
      throw new OpenPathError(
        'OPEN_PATH_NOT_ALLOWED',
        'Path is not an openable Foundry target',
        403,
      );
    }

    try {
      statSync(target);
    } catch (error) {
      if (isMissing(error)) {
        throw new OpenPathError(
          'OPEN_PATH_NOT_FOUND',
          'The target path does not exist',
          404,
        );
      }
      throw error;
    }

    this.opener(target);
    return { path: target };
  }
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && Reflect.get(error, 'code') === 'ENOENT';
}

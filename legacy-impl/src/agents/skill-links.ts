import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readlinkSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { isValidSkillName } from '@dhzh/foundry-shared';
import type { SkillAgent } from '@dhzh/foundry-shared';

import { syncDirectory } from '../storage/files';
import { STORAGE_DIRECTORIES } from '../storage/directories';
import { agentRegistry, displayHomePath, resolveHomePath } from './registry';
import type { AgentRegistry } from './registry';

export interface SkillLinkChange {
  previousName: string;
  name: string | null;
  agentIds?: string[];
  // Explicit assignment replaces the named destination; metadata synchronization preserves foreign entries.
  assignment?: true;
}

export class SkillAgentNotFoundError extends Error {
  readonly code = 'SKILL_AGENT_NOT_FOUND';

  constructor(id: string) {
    super(`Agent does not support skills: ${id}`);
  }
}

export class SkillLinkConflictError extends Error {
  readonly code = 'SKILL_LINK_CONFLICT';

  constructor(filename: string) {
    super(`An unrelated entry already exists at the agent skill destination: ${filename}`);
  }
}

/**
Only named entries in registered agent locations can be changed.
*/
export class AgentSkillLinks {
  constructor(
    private readonly libraryRoot: string,
    private readonly homeDirectory: string,
    private readonly registry: AgentRegistry = agentRegistry,
  ) {}

  private source(name: string): string {
    if (name !== name.trim() || !isValidSkillName(name)) {
      throw new Error('Invalid agent skill link name');
    }
    return path.resolve(this.libraryRoot, STORAGE_DIRECTORIES.skills, name);
  }

  private destinations(change: SkillLinkChange) {
    const previousSource = this.source(change.previousName);
    const source = change.name === null ? null : this.source(change.name);
    const adapters = this.registry.supporting('skills');
    const agentIds = change.agentIds ?? [];
    for (const id of agentIds) {
      if (adapters.every((adapter) => adapter.id !== id)) {
        throw new SkillAgentNotFoundError(id);
      }
    }
    const directories = new Set(adapters.filter((adapter) => !change.agentIds || change.agentIds.includes(adapter.id)).map((adapter) =>
      resolveHomePath(this.homeDirectory, adapter.capabilities.skills.directory)));
    return [...directories].map((directory) => ({
      directory,
      previous: path.join(directory, change.previousName),
      destination: change.name === null ? null : path.join(directory, change.name),
      previousSource,
      source,
    }));
  }

  targets(): SkillAgent[] {
    return this.registry.supporting('skills').map((adapter) => ({
      id: adapter.id,
      name: adapter.name,
      icon: adapter.icon.name,
      directory: displayHomePath(adapter.capabilities.skills.directory),
    }));
  }

  assignedAgentIds(name: string): string[] {
    const source = this.source(name);
    return this.registry.supporting('skills').filter((adapter) =>
      isLinkTo(path.join(resolveHomePath(this.homeDirectory, adapter.capabilities.skills.directory), name), source)).map((adapter) => adapter.id);
  }

  linkedNames(): string[] {
    const names = new Set<string>();
    for (const { directory } of this.targets()) {
      const absolute = path.join(this.homeDirectory, directory.slice(2));
      let entries: string[];
      try {
        entries = readdirSync(absolute);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          continue;
        }
        throw error;
      }
      for (const name of entries) {
        if (isValidSkillName(name) && name === name.trim()
          && isLinkTo(path.join(absolute, name), this.source(name))) {
          names.add(name);
        }
      }
    }
    return [...names];
  }

  validate(change: SkillLinkChange): void {
    for (const { destination, source, previousSource } of this.destinations(change)) {
      if (destination && source && canonicalEntry(destination) === canonicalEntry(source)) {
        throw new SkillLinkConflictError(destination);
      }
      if (destination && source && !change.assignment && hasEntry(destination)
        && !isLinkTo(destination, source) && !isLinkTo(destination, previousSource)) {
        throw new SkillLinkConflictError(destination);
      }
    }
  }

  apply(change: SkillLinkChange): void {
    this.validate(change);
    for (const { directory, previous, destination, source, previousSource } of this.destinations(change)) {
      if (destination && source) {
        mkdirSync(directory, { recursive: true, mode: 0o700 });
        const token = createHash('sha256').update(`${destination}\0${source}`).digest('hex');
        const temporary = path.join(directory, `.foundry-${token}.tmp`);
        try {
          if (hasEntry(temporary) && !isLinkTo(temporary, source)) {
            throw new SkillLinkConflictError(temporary);
          }
          // Reuse our pending replacement after an interrupted process.
          if (!hasEntry(temporary)) {
            symlinkSync(source, temporary, 'dir');
          }
          // Validate again immediately before replacing an existing link.
          if (!change.assignment && hasEntry(destination) && !isLinkTo(destination, source)
            && !isLinkTo(destination, previousSource)) {
            throw new SkillLinkConflictError(destination);
          }
          // rename replaces files and symlinks directly; an ordinary directory needs removal first.
          // rm never follows child symlinks, and the journal recreates this link after interruption.
          if (change.assignment && hasEntry(destination) && lstatSync(destination).isDirectory()) {
            rmSync(destination, { recursive: true, force: true });
          }
          renameSync(temporary, destination);
          syncDirectory(directory);
        } finally {
          if (isLinkTo(temporary, source)) {
            unlinkSync(temporary);
          }
        }
      }
      const shouldUnlink = change.assignment
        ? hasEntry(previous) && lstatSync(previous).isSymbolicLink()
        : isLinkTo(previous, previousSource);
      if (previous === destination || !shouldUnlink) {
        continue;
      }

      try {
        unlinkSync(previous);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw error;
        }
      }
      syncDirectory(directory);
    }
  }
}

function hasEntry(filename: string): boolean {
  try {
    lstatSync(filename);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

function isLinkTo(filename: string, source: string): boolean {
  return hasEntry(filename) && lstatSync(filename).isSymbolicLink()
    && canonicalEntry(path.resolve(path.dirname(filename), readlinkSync(filename))) === canonicalEntry(source);
}

function canonicalEntry(filename: string): string {
  try {
    // Resolve directory aliases while allowing the source basename to be missing.
    return path.join(realpathSync(path.dirname(filename)), path.basename(filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return filename;
    }
    throw error;
  }
}

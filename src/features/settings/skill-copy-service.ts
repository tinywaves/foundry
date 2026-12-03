import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, lstat, mkdir, readdir, readFile, rename, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  BUNDLED_SKILL_TARGETS,
} from '@dhzh/foundry-shared';
import type {
  BundledSkillCopyResult,
  BundledSkillStatus,
  BundledSkillStatusResult,
  BundledSkillTarget,
  BundledSkillTargetInfo,
  BundledSkillTargetsResult,
} from '@dhzh/foundry-shared';
import packageJson from '../../../package.json' with { type: 'json' };

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
const SKILL_NAME = 'foundry';

export interface BundledSkillCopyServiceOptions {
  skillRoot?: string;
  homeDirectory?: string;
}

export class BundledSkillCopyService {
  private readonly configuredSkillRoot: string | undefined;
  private readonly homeDirectory: string;

  constructor({
    skillRoot,
    homeDirectory = homedir(),
  }: BundledSkillCopyServiceOptions = {}) {
    this.configuredSkillRoot = skillRoot;
    this.homeDirectory = path.resolve(homeDirectory);
  }

  private async copyToTarget(
    target: BundledSkillTarget,
  ): Promise<BundledSkillTargetInfo> {
    const skillRoot = this.configuredSkillRoot ?? resolveBundledSkillRoot();
    if (!existsSync(path.join(skillRoot, 'SKILL.md'))) {
      throw new BundledSkillCopyError(
        'SKILL_NOT_FOUND',
        'The bundled Foundry skill was not found',
      );
    }

    const resolvedParent = this.getTargetParent(target);
    const destination = path.join(resolvedParent, SKILL_NAME);
    const temporaryDirectory = path.join(
      resolvedParent,
      `.${SKILL_NAME}-${randomUUID()}.tmp`,
    );
    const backupDirectory = path.join(
      resolvedParent,
      `.${SKILL_NAME}-${randomUUID()}.backup`,
    );

    try {
      await mkdir(resolvedParent, { recursive: true });
      await cp(skillRoot, temporaryDirectory, {
        recursive: true,
        errorOnExist: true,
      });
      await replaceDirectory(temporaryDirectory, destination, backupDirectory);
      return { target, destination };
    } catch (error) {
      await rm(temporaryDirectory, { recursive: true, force: true });
      if (error instanceof BundledSkillCopyError) {
        throw error;
      }
      throw new BundledSkillCopyError(
        'SKILL_COPY_FAILED',
        'Unable to copy the Foundry skill',
        { cause: error },
      );
    }
  }

  private getTargetParent(target: BundledSkillTarget): string {
    return path.join(
      this.homeDirectory,
      target === 'agents' ? '.agents' : '.claude',
      'skills',
    );
  }

  getTargets(): BundledSkillTargetsResult {
    return {
      targets: (['agents', 'claude'] as const).map((target) => ({
        target,
        destination: path.join(this.getTargetParent(target), SKILL_NAME),
      })),
    };
  }

  async getStatus(): Promise<BundledSkillStatusResult> {
    const skillRoot = this.configuredSkillRoot ?? resolveBundledSkillRoot();
    return {
      version: packageJson.version,
      targets: await Array.fromAsync(
        BUNDLED_SKILL_TARGETS,
        async (target) => {
          const destination = path.join(
            this.getTargetParent(target),
            SKILL_NAME,
          );
          return {
            target,
            destination,
            status: await compareSkillDirectories(skillRoot, destination),
          };
        },
      ),
    };
  }

  async copyToTargets(
    targets: readonly BundledSkillTarget[],
  ): Promise<BundledSkillCopyResult> {
    return {
      installed: await Array.fromAsync(
        targets,
        (target) => this.copyToTarget(target),
      ),
    };
  }
}

export class BundledSkillCopyError extends Error {
  constructor(
    readonly code: 'SKILL_COPY_FAILED' | 'SKILL_NOT_FOUND',
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'BundledSkillCopyError';
  }
}

export function resolveBundledSkillRoot(): string {
  const candidates = [
    path.resolve(moduleDirectory, 'skills', SKILL_NAME),
    path.resolve(moduleDirectory, '..', '..', '..', 'skills', SKILL_NAME),
    path.resolve(process.cwd(), 'skills', SKILL_NAME),
  ];
  const skillRoot = candidates.find((candidate) =>
    existsSync(path.join(candidate, 'SKILL.md')));

  if (!skillRoot) {
    throw new BundledSkillCopyError(
      'SKILL_NOT_FOUND',
      'The bundled Foundry skill was not found',
    );
  }

  return skillRoot;
}

async function compareSkillDirectories(
  source: string,
  destination: string,
): Promise<BundledSkillStatus> {
  try {
    const destinationStat = await lstat(destination);
    if (!destinationStat.isDirectory()) {
      return 'outdated';
    }
  } catch (error) {
    return isNotFoundError(error) ? 'missing' : 'outdated';
  }

  try {
    return await isSameSkillDirectory(source, destination)
      ? 'current'
      : 'outdated';
  } catch {
    return 'outdated';
  }
}

async function isSameSkillDirectory(
  source: string,
  destination: string,
): Promise<boolean> {
  const [sourceEntries, destinationEntries] = await Promise.all([
    readdir(source, { withFileTypes: true }),
    readdir(destination, { withFileTypes: true }),
  ]);
  if (sourceEntries.length !== destinationEntries.length) {
    return false;
  }

  const destinationByName = new Map(
    destinationEntries.map((entry) => [entry.name, entry]),
  );
  for (const sourceEntry of sourceEntries) {
    const destinationEntry = destinationByName.get(sourceEntry.name);
    if (
      destinationEntry?.isDirectory() !== sourceEntry.isDirectory()
      || destinationEntry.isFile() !== sourceEntry.isFile()
      || sourceEntry.isSymbolicLink()
      || destinationEntry.isSymbolicLink()
    ) {
      return false;
    }

    const sourcePath = path.join(source, sourceEntry.name);
    const destinationPath = path.join(destination, sourceEntry.name);
    if (sourceEntry.isDirectory()) {
      if (!await isSameSkillDirectory(sourcePath, destinationPath)) {
        return false;
      }
    } else if (sourceEntry.isFile()) {
      const [sourceContents, destinationContents] = await Promise.all([
        readFile(sourcePath),
        readFile(destinationPath),
      ]);
      if (!sourceContents.equals(destinationContents)) {
        return false;
      }
    } else {
      return false;
    }
  }

  return true;
}

function isNotFoundError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && Reflect.get(error, 'code') === 'ENOENT';
}

async function replaceDirectory(
  source: string,
  destination: string,
  backup: string,
): Promise<void> {
  const hasExistingDestination = existsSync(destination);
  if (hasExistingDestination) {
    await rename(destination, backup);
  }

  try {
    await rename(source, destination);
    if (hasExistingDestination) {
      await rm(backup, { recursive: true, force: true });
    }
  } catch (error) {
    if (hasExistingDestination && !existsSync(destination) && existsSync(backup)) {
      await rename(backup, destination);
    }
    throw error;
  }
}

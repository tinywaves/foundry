import { lstatSync, readlinkSync, realpathSync, rmSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { getAgentSkillBringInBlockReason } from '@dhzh/foundry-shared';
import type {
  AgentRecord,
  CreateSkillInput,
  DeleteAgentSkillResult,
  ImportSkillsResult,
  Skill,
  SkillAssignment,
  SkillAssignments,
  SkillFileNode,
  SkillDetail,
} from '@dhzh/foundry-shared';

import { STORAGE_DIRECTORIES } from '../../storage/directories';
import type { FoundryStorage, StorageTreeEntry } from '../../storage/store';
import { defaultAgentRecord } from '../agents/repository';
import { getAgentDefinitions } from '../agents/definitions';
import { SkillAgentNotFoundError } from '../../agents/skill-links';
import { readInstalledSkills } from '../agents/installed-skills';
import {
  invalidSkillImport,
  isSkillName,
  parseCreateSkillInput,
  parseImportSkillInput,
  parseImportSkillUrlInput,
  parseSaveSkillFilesInput,
  validateLocalSkill,
  SkillFileError,
  SkillNameConflictError,
  SkillInputError,
  SkillNotFoundError,
} from './contracts';
import { SkillsRepository } from './repository';
import { SkillFiles } from './files';
import { readLocalSkills, readSingleLocalSkill } from './local-import';
import type { SkillImportSource } from './local-import';
import { readUrlSkills } from './url-import';

export class SkillsService {
  private readonly repository: SkillsRepository;
  private readonly files: SkillFiles;

  constructor(private readonly storage: FoundryStorage) {
    this.repository = new SkillsRepository(storage);
    this.files = new SkillFiles(storage, this.repository);
  }

  private assignmentRecords(): AgentRecord[] {
    const records = new Map(this.storage.all('agents').map((record) => [record.id, record]));
    const missing = this.storage.listSkillAgents().filter(({ id }) => !records.get(id)?.skills);
    if (missing.length > 0) {
      // Import existing links once. From then on the saved assignment is authoritative.
      const previous = this.list().map(({ name }) => ({ name, agentIds: this.storage.discoverLinkedSkillAgents(name) }));
      const now = Date.now();
      for (const { id } of missing) {
        const record = records.get(id) ?? defaultAgentRecord(id);
        record.skills = {
          skillNames: previous.filter(({ agentIds }) => agentIds.includes(id)).map(({ name }) => name),
          createdAt: now,
          updatedAt: now,
        };
        this.storage.put('agents', record);
        records.set(id, record);
      }
    }
    return records.values().toArray();
  }

  private assignedIds(name: string, records: AgentRecord[]): string[] {
    return this.storage.listSkillAgents().filter(({ id }) => records.some((record) =>
      record.id === id && record.skills?.skillNames.includes(name))).map(({ id }) => id);
  }

  private importSource({ isBatch, candidates }: SkillImportSource): ImportSkillsResult {
    if (candidates.length === 0) {
      invalidSkillImport('SKILL_IMPORT_NO_SKILLS', 'The source contains no skill folders at the first level');
    }
    const result: ImportSkillsResult = { imported: [], skipped: [] };
    for (const candidate of candidates) {
      try {
        if (candidate.readError) {
          throw candidate.readError;
        }
        if (candidate.hasUnsupportedEntries) {
          invalidSkillImport('SKILL_IMPORT_UNSUPPORTED_ENTRIES', 'The skill contains symbolic links or unsupported entries');
        }
        const { skill, entries } = validateLocalSkill({ entries: candidate.entries });
        result.imported.push(this.repository.import(skill, entries));
      } catch (error) {
        if (!isBatch || !(error instanceof SkillFileError || error instanceof SkillInputError || error instanceof SkillNameConflictError)) {
          throw error;
        }
        result.skipped.push({ source: candidate.source, code: error.code, message: error.message });
      }
    }
    return result;
  }

  applyAssignments(): void {
    this.storage.transaction(() => {
      const records = this.storage.all('agents');
      const skills = new Set(this.list().map(({ name }) => name));
      for (const record of records) {
        if (record.skills?.skillNames.some((name) => !skills.has(name))) {
          throw new SkillInputError('Assigned skill does not exist');
        }
      }
      const agentIds = this.storage.listSkillAgents().map(({ id }) => id);
      for (const id of agentIds) {
        const record = records.find((record) => record.id === id) ?? defaultAgentRecord(id);
        if (record.skills) {
          continue;
        }
        const now = Date.now();
        this.storage.put('agents', { ...record, skills: { skillNames: [], createdAt: now, updatedAt: now } });
      }
      const names = new Set([...skills, ...this.storage.linkedSkillNames()]);
      for (const name of names) {
        const assigned = this.assignedIds(name, records);
        const removed = agentIds.filter((id) => !assigned.includes(id));
        if (assigned.length > 0) {
          this.storage.syncAgentSkillLinks({ previousName: name, name, agentIds: assigned });
        }
        if (removed.length > 0) {
          this.storage.syncAgentSkillLinks({ previousName: name, name: null, agentIds: removed });
        }
      }
    });
  }

  create(input: CreateSkillInput): Skill {
    return this.repository.create(parseCreateSkillInput(input));
  }

  async importLocal(input: unknown): Promise<ImportSkillsResult> {
    const source = parseImportSkillInput(input);
    return this.importSource(await readLocalSkills(source.path));
  }

  async importUrl(input: unknown): Promise<ImportSkillsResult> {
    const source = parseImportSkillUrlInput(input);
    return this.importSource(await readUrlSkills(source.url));
  }

  get(name: string): Skill {
    const skill = this.repository.get(name);
    if (!skill) {
      throw new SkillNotFoundError(name);
    }
    return skill;
  }

  list(): Skill[] {
    return this.repository.list();
  }

  assignments(): SkillAssignments {
    return this.storage.transaction(() => {
      const records = this.assignmentRecords();
      return {
        agents: this.storage.listSkillAgents(),
        skills: this.list().map(({ name }) => ({ name, agentIds: this.assignedIds(name, records) })),
      };
    });
  }

  setAssignment(name: string, agentId: string, isAssigned: boolean): SkillAssignment {
    this.storage.transaction(() => {
      if (!isSkillName(name)) {
        throw new SkillInputError('Invalid skill name');
      }
      if (this.storage.listSkillAgents().every(({ id }) => id !== agentId)) {
        throw new SkillAgentNotFoundError(agentId);
      }
      if (isAssigned) {
        this.get(name);
      }
      const record = this.storage.get('agents', agentId) ?? defaultAgentRecord(agentId);
      const now = Date.now();
      const skills = record.skills ?? { skillNames: [], createdAt: now, updatedAt: now };
      const skillNames = skills.skillNames.filter((current) => current !== name);
      if (isAssigned) {
        skillNames.push(name);
      }
      this.storage.put('agents', {
        ...record,
        skills: { ...skills, skillNames, updatedAt: now },
      });
      this.storage.syncAgentSkillLinks({ previousName: name, name: isAssigned ? name : null, agentIds: [agentId], assignment: true });
    });
    return { name, agentIds: this.assignedIds(name, this.storage.all('agents')) };
  }

  async bringIn(agentId: string, directoryName: string): Promise<Skill> {
    if (!isSkillName(directoryName)) {
      throw new SkillInputError('Invalid skill name');
    }
    const definition = getAgentDefinitions(this.storage.agentHomeDirectory)
      .find(({ id }) => id === agentId);
    if (!definition?.skillsDirectoryPath) {
      throw new SkillAgentNotFoundError(agentId);
    }
    const libraryRoot = path.join(this.storage.path, STORAGE_DIRECTORIES.skills);
    const installed = readInstalledSkills(definition.skillsDirectoryPath, libraryRoot)
      .find(({ directoryName: name }) => name === directoryName);
    if (!installed) {
      throw new SkillNotFoundError(directoryName);
    }
    const blockReason = getAgentSkillBringInBlockReason(installed);
    if (blockReason === 'managed') {
      throw new SkillFileError('SKILL_ALREADY_MANAGED', 'Skill is already managed by Foundry', 409);
    }
    if (blockReason === 'invalid-name') {
      throw new SkillInputError('Invalid skill name');
    }
    if (blockReason === 'name-mismatch') {
      throw new SkillInputError('Skill name must match its directory; use the rename action to change it');
    }

    let source: string;
    try {
      source = realpathSync(path.join(definition.skillsDirectoryPath, directoryName));
    } catch {
      throw new SkillFileError('SKILL_IMPORT_READ_FAILED', 'Unable to resolve the installed skill', 400);
    }

    let importInput: { skill: Skill; entries: StorageTreeEntry[] } | undefined;
    if (!this.repository.get(directoryName)) {
      const candidate = await readSingleLocalSkill(source);
      importInput = validateLocalSkill({ entries: candidate.entries });
      if (importInput.skill.name !== directoryName) {
        throw new SkillInputError('Skill name must match its directory; use the rename action to change it');
      }
    }

    this.storage.transaction(() => {
      if (importInput && !this.repository.get(importInput.skill.name)) {
        this.repository.import(importInput.skill, importInput.entries);
      }
      const record = this.storage.get('agents', agentId) ?? defaultAgentRecord(agentId);
      const now = Date.now();
      const skills = record.skills ?? { skillNames: [], createdAt: now, updatedAt: now };
      const skillNames = skills.skillNames.filter((name) => name !== directoryName);
      skillNames.push(directoryName);
      this.storage.put('agents', {
        ...record,
        skills: { ...skills, skillNames, updatedAt: now },
      });
      this.storage.syncAgentSkillLinks({
        previousName: directoryName,
        name: directoryName,
        agentIds: [agentId],
        assignment: true,
      });
    });
    return this.get(directoryName);
  }

  deleteInstalled(agentId: string, directoryName: string): DeleteAgentSkillResult {
    const definition = getAgentDefinitions(this.storage.agentHomeDirectory)
      .find(({ id }) => id === agentId);
    if (!definition?.skillsDirectoryPath) {
      throw new SkillAgentNotFoundError(agentId);
    }
    if (!directoryName || directoryName === '.' || directoryName === '..'
      || directoryName !== path.basename(directoryName) || directoryName.includes('\\')) {
      throw new SkillInputError('Invalid installed skill directory name');
    }
    const skillsDirectoryPath = definition.skillsDirectoryPath;

    return this.storage.transaction(() => {
      const entry = path.join(skillsDirectoryPath, directoryName);
      let kind: DeleteAgentSkillResult['kind'];
      try {
        const info = lstatSync(entry);
        kind = info.isSymbolicLink() ? 'link' : (info.isDirectory() ? 'directory' : 'file');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          throw new SkillNotFoundError(directoryName);
        }
        throw error;
      }

      const isManagedLink = kind === 'link'
        && isLinkToLibrarySkill(entry, path.join(this.storage.path, STORAGE_DIRECTORIES.skills, directoryName));
      if (kind === 'link') {
        unlinkSync(entry);
      } else {
        rmSync(entry, { recursive: true, force: true });
      }

      const record = this.storage.get('agents', agentId);
      if (isManagedLink && record?.skills?.skillNames.includes(directoryName)) {
        this.storage.put('agents', {
          ...record,
          skills: {
            ...record.skills,
            skillNames: record.skills.skillNames.filter((name) => name !== directoryName),
            updatedAt: Date.now(),
          },
        });
      }
      return { agentId, directoryName, kind };
    });
  }

  update(name: string, input: CreateSkillInput): Skill {
    const parsed = parseCreateSkillInput(input);
    return this.storage.transaction(() => {
      const records = this.assignmentRecords();
      const agentIds = this.assignedIds(name, records);
      const updated = this.repository.update(name, parsed);
      if (name !== parsed.name) {
        for (const record of records) {
          if (record.skills?.skillNames.includes(name)) {
            this.storage.put('agents', {
              ...record,
              skills: {
                ...record.skills,
                skillNames: record.skills.skillNames.map((current) => (current === name ? parsed.name : current)),
                updatedAt: Date.now(),
              },
            });
          }
        }
      }
      this.storage.syncAgentSkillLinks({ previousName: name, name: parsed.name, agentIds });
      return updated;
    });
  }

  detail(name: string): SkillDetail {
    return this.storage.transaction(() => ({ ...this.get(name), files: this.files.read(name) }));
  }

  saveFiles(name: string, files: SkillFileNode[]): SkillDetail {
    const input = parseSaveSkillFilesInput({ files });
    this.storage.transaction(() => this.files.replace(name, input.files));
    return this.detail(name);
  }

  delete(name: string): Skill {
    return this.storage.transaction(() => {
      const records = this.assignmentRecords();
      const deleted = this.repository.delete(name);
      for (const record of records) {
        if (record.skills?.skillNames.includes(name)) {
          this.storage.put('agents', {
            ...record,
            skills: {
              ...record.skills,
              skillNames: record.skills.skillNames.filter((current) => current !== name),
              updatedAt: Date.now(),
            },
          });
        }
      }
      this.storage.syncAgentSkillLinks({ previousName: name, name: null });
      return deleted;
    });
  }
}

function isLinkToLibrarySkill(entry: string, source: string): boolean {
  try {
    if (!lstatSync(entry).isSymbolicLink()) {
      return false;
    }
    const target = path.resolve(path.dirname(entry), readlinkSync(entry));
    return canonicalPath(target) === canonicalPath(source);
  } catch {
    return false;
  }
}

function canonicalPath(filename: string): string {
  try {
    return path.join(realpathSync(path.dirname(filename)), path.basename(filename));
  } catch {
    return path.resolve(filename);
  }
}

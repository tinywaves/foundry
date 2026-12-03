import { createHash } from 'node:crypto';
import { agentRegistry } from '../../agents/registry';
import type { ImportedFiles } from './files';
import path from 'node:path';
import type { AgentRecord, FoundryData } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import { STORAGE_DIRECTORIES, STORAGE_TREE_DIRECTORIES } from '../../storage/directories';
import { defaultAgentRecord } from '../agents/repository';
import {
  listInstructions,
  serializeInstruction,
} from '../instructions/repository';

export function replaceImportedData(storage: FoundryStorage, data: FoundryData): string {
  return storage.transaction(() => {
    const importedInstructionIds = new Set(
      data.instructions.map(({ id }) => id),
    );
    for (const instruction of listInstructions(storage)) {
      if (!importedInstructionIds.has(instruction.id)) {
        storage.removeTextFile(instructionPath(instruction.id));
      }
    }
    for (const instruction of data.instructions) {
      storage.putTextFile(
        instructionPath(instruction.id),
        serializeInstruction(instruction),
      );
    }

    const importedAgentIds = new Set(data.agents.map(({ id }) => id));
    const currentAgents = new Map(storage.all('agents').map((agent) => [agent.id, agent]));
    for (const agent of currentAgents.values()) {
      if (!importedAgentIds.has(agent.id)) {
        if (agent.skills) {
          storage.put('agents', { ...defaultAgentRecord(agent.id), skills: agent.skills });
        } else {
          storage.remove('agents', agent.id);
        }
      }
    }
    for (const agent of data.agents) {
      const skills = currentAgents.get(agent.id)?.skills;
      storage.put('agents', { ...agent, ...(skills && { skills }) });
    }

    storage.setSettings(data.settings);
    return agentConfigurationRevision(storage);
  });
}

function instructionPath(id: string): string {
  return path.join(STORAGE_DIRECTORIES.instructions, `${id}.md`);
}

export function replaceImportedFiles(storage: FoundryStorage, data: ImportedFiles): string {
  return storage.transaction(() => {
    for (const root of STORAGE_TREE_DIRECTORIES) {
      storage.replaceTree(root, data.entries.filter((entry) => entry.path.startsWith(`${root}/`) && entry.path !== `${root}/`).map((entry) => ({
        path: entry.path.slice(root.length + 1).replace(/\/$/u, ''),
        contents: entry.contents?.toString('base64') ?? null,
      })));
    }
    storage.setSettings(data.settings);
    const records = data.entries.filter((entry) => entry.path.startsWith(`${STORAGE_DIRECTORIES.agents}/`) && entry.contents !== null)
      .map((entry) => JSON.parse(entry.contents!.toString('utf8')) as AgentRecord);
    return revisionOfRecords(records);
  });
}

export function agentConfigurationRevision(storage: FoundryStorage): string {
  return revisionOfRecords(storage.all('agents'));
}

function revisionOfRecords(records: AgentRecord[]): string {
  return createHash('sha256').update(JSON.stringify(records.toSorted((a, b) => a.id.localeCompare(b.id)))).digest('hex');
}

export function clearImportedAgentConfiguration(storage: FoundryStorage): void {
  for (const { id } of agentRegistry.list()) {
    const current = storage.get('agents', id) ?? defaultAgentRecord(id);
    const now = Date.now();
    storage.put('agents', {
      ...current,
      instructions: { ...current.instructions, instructionIds: [], enabled: false, updatedAt: now },
      skills: { skillNames: [], createdAt: current.skills?.createdAt ?? now, updatedAt: now },
    });
  }
}

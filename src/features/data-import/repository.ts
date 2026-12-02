import path from 'node:path';
import type { FoundryData } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import { defaultAgentRecord } from '../agents/repository';
import {
  listInstructions,
  serializeInstruction,
} from '../instructions/repository';

export function replaceImportedData(storage: FoundryStorage, data: FoundryData): void {
  storage.transaction(() => {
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
  });
}

function instructionPath(id: string): string {
  return path.join('instructions', `${id}.md`);
}

import os from 'node:os';
import path from 'node:path';
import type {
  Agent,
  AgentInstructionsRecord,
  AgentSkillDetail,
  AgentSkillSummary,
} from '@dhzh/foundry-shared';

import { STORAGE_DIRECTORIES } from '../../storage/directories';
import type { FoundryStorage } from '../../storage/store';
import { InstructionsService } from '../instructions/service';
import { AgentError } from './contracts';
import { getAgentDefinitions } from './definitions';
import type { AgentDefinition } from './definitions';
import { writeAgentInstructionDocument } from './external-file';
import { readInstalledSkillDetail, readInstalledSkills } from './installed-skills';
import { SkillNotFoundError } from '../skills/contracts';
import {
  getAgentRecord,
  defaultAgentRecord,
  listAgentRecords,
  saveAgentRecord,
} from './repository';

export class AgentsService {
  private readonly definitions: AgentDefinition[];

  constructor(
    private readonly storage: FoundryStorage,
    private readonly instructionsService: InstructionsService
      = new InstructionsService(storage),
    homeDirectory = os.homedir(),
  ) {
    this.definitions = getAgentDefinitions(homeDirectory);
  }

  private requireDefinition(agentId: string): AgentDefinition {
    const definition = this.definitions.find(({ id }) => id === agentId);
    if (!definition) {
      throw new AgentError(
        'AGENT_NOT_FOUND',
        `Unknown agent: ${agentId}`,
        404,
      );
    }
    return definition;
  }

  private readAssignedInstructions(instructionIds: string[]) {
    const instructions = new Map(
      this.instructionsService.list().map((instruction) => [
        instruction.id,
        instruction,
      ]),
    );
    return instructionIds.map((instructionId) => {
      const instruction = instructions.get(instructionId);
      if (!instruction) {
        throw new AgentError(
          'UNKNOWN_INSTRUCTION',
          `Unknown instruction: ${instructionId}`,
          400,
        );
      }
      return instruction;
    });
  }

  list(): Agent[] {
    const records = new Map(
      listAgentRecords(this.storage).map((record) => [record.id, record]),
    );
    return this.definitions.map((definition) => toAgent(
      definition,
      (records.get(definition.id) ?? defaultAgentRecord(definition.id)).instructions,
    ));
  }

  listInstalledSkills(agentId: string): AgentSkillSummary[] {
    const definition = this.requireDefinition(agentId);
    if (!definition.skillsDirectoryPath) {
      throw new AgentError(
        'AGENT_SKILLS_NOT_SUPPORTED',
        `Agent does not support skills: ${agentId}`,
        404,
      );
    }
    return readInstalledSkills(
      definition.skillsDirectoryPath,
      path.join(this.storage.path, STORAGE_DIRECTORIES.skills),
    );
  }

  getInstalledSkill(agentId: string, directoryName: string): AgentSkillDetail {
    const definition = this.requireDefinition(agentId);
    if (!definition.skillsDirectoryPath) {
      throw new AgentError(
        'AGENT_SKILLS_NOT_SUPPORTED',
        `Agent does not support skills: ${agentId}`,
        404,
      );
    }
    const detail = readInstalledSkillDetail(
      definition.skillsDirectoryPath,
      directoryName,
      path.join(this.storage.path, STORAGE_DIRECTORIES.skills),
    );
    if (!detail) {
      throw new SkillNotFoundError(directoryName);
    }
    return detail;
  }

  updateInstructions(agentId: string, instructionIds: string[]): Agent {
    const definition = this.requireDefinition(agentId);
    return this.storage.transaction(() => {
      const instructions = this.readAssignedInstructions(instructionIds);
      const record = getAgentRecord(this.storage, agentId)
        ?? defaultAgentRecord(agentId);
      const current = record.instructions;
      const isEnabled = instructionIds.length > 0 && current.enabled;
      if (current.enabled) {
        writeAgentInstructionDocument(
          definition,
          instructions.map(({ content }) => content),
          instructionIds.length === 0,
        );
      }
      const updatedAt = Date.now();
      const saved = saveAgentRecord(this.storage, {
        ...record,
        instructions: {
          ...current,
          instructionIds,
          enabled: isEnabled,
          updatedAt,
        },
      });

      return toAgent(definition, saved.instructions);
    });
  }

  setEnabled(agentId: string, isEnabled: boolean): Agent {
    const definition = this.requireDefinition(agentId);

    return this.storage.transaction(() => {
      const record = getAgentRecord(this.storage, agentId)
        ?? defaultAgentRecord(agentId);
      const current = record.instructions;
      if (isEnabled) {
        if (current.instructionIds.length === 0) {
          throw new AgentError(
            'AGENT_HAS_NO_INSTRUCTIONS',
            'Add at least one instruction before enabling this agent',
            400,
          );
        }
        const instructions = this.readAssignedInstructions(current.instructionIds);
        writeAgentInstructionDocument(
          definition,
          instructions.map(({ content }) => content),
          false,
        );
      } else {
        writeAgentInstructionDocument(definition, [], true);
      }

      const updatedAt = Date.now();
      return toAgent(definition, saveAgentRecord(this.storage, {
        ...record,
        instructions: {
          ...current,
          enabled: isEnabled,
          updatedAt,
        },
      }).instructions);
    });
  }

  reapply(agentId: string): Agent {
    const definition = this.requireDefinition(agentId);

    return this.storage.transaction(() => {
      const record = getAgentRecord(this.storage, agentId)
        ?? defaultAgentRecord(agentId);
      const current = record.instructions;
      if (!current.enabled) {
        throw new AgentError(
          'AGENT_DISABLED',
          'Enable this agent before reapplying its instructions',
          409,
        );
      }
      const instructions = this.readAssignedInstructions(current.instructionIds);
      writeAgentInstructionDocument(
        definition,
        instructions.map(({ content }) => content),
        false,
      );

      const updatedAt = Date.now();
      return toAgent(definition, saveAgentRecord(this.storage, {
        ...record,
        instructions: {
          ...current,
          updatedAt,
        },
      }).instructions);
    });
  }

  applyConfiguration(): void {
    this.storage.transaction(() => {
      const records = new Map(listAgentRecords(this.storage).map((record) => [record.id, record]));
      this.storage.syncAgentInstructions(this.definitions.map((definition) => {
        const state = (records.get(definition.id) ?? defaultAgentRecord(definition.id)).instructions;
        return {
          agentId: definition.id,
          enabled: state.enabled,
          contents: state.enabled ? this.readAssignedInstructions(state.instructionIds).map(({ content }) => content) : [],
        };
      }));
    });
  }

  instructionFileTarget(agentId: string): {
    instructionFile: string;
    filePath: string;
  } {
    const definition = this.requireDefinition(agentId);
    return {
      instructionFile: definition.instructionFile,
      filePath: definition.filePath,
    };
  }
}

function toAgent(
  definition: AgentDefinition,
  record: AgentInstructionsRecord,
): Agent {
  return {
    id: definition.id,
    name: definition.name,
    icon: definition.icon,
    capabilities: definition.capabilities,
    instructionFile: definition.instructionFile,
    enabled: record.enabled,
    instructionIds: record.instructionIds,
  };
}

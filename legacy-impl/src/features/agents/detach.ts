import type { Instruction } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import { listInstructions } from '../instructions/repository';
import { getAgentDefinitions } from './definitions';
import { writeAgentInstructionDocument } from './external-file';
import {
  listAgentRecords,
  saveAgentRecord,
} from './repository';

export function detachInstructionFromAgents(
  storage: FoundryStorage,
  instructionId: string,
  homeDirectory: string,
): void {
  const records = listAgentRecords(storage).filter(({ instructions }) =>
    instructions.instructionIds.includes(instructionId));
  if (records.length === 0) {
    return;
  }

  const definitions = new Map(
    getAgentDefinitions(homeDirectory).map((definition) => [
      definition.id,
      definition,
    ]),
  );
  const instructions = new Map(
    listInstructions(storage).map((instruction) => [
      instruction.id,
      instruction,
    ]),
  );
  const updatedAt = Date.now();

  for (const record of records) {
    const current = record.instructions;
    const instructionIds = current.instructionIds.filter(
      (id) => id !== instructionId,
    );
    const definition = definitions.get(record.id);
    if (definition && current.enabled) {
      const contents = instructionIds
        .map((id) => instructions.get(id)?.content)
        .filter((content): content is string => content !== undefined);
      const isRemoval = instructionIds.length === 0;
      writeAgentInstructionDocument(definition, contents, isRemoval);
    }

    saveAgentRecord(storage, {
      ...record,
      instructions: {
        ...current,
        instructionIds,
        enabled: instructionIds.length > 0 && current.enabled,
        updatedAt,
      },
    });
  }
}

export function syncInstructionToAgents(
  storage: FoundryStorage,
  instruction: Instruction,
  homeDirectory: string,
): void {
  const records = listAgentRecords(storage).filter(({ instructions }) =>
    instructions.enabled && instructions.instructionIds.includes(instruction.id));
  if (records.length === 0) {
    return;
  }

  const definitions = new Map(
    getAgentDefinitions(homeDirectory).map((definition) => [
      definition.id,
      definition,
    ]),
  );
  const instructionContents = new Map(
    listInstructions(storage).map((item) => [item.id, item.content]),
  );
  instructionContents.set(instruction.id, instruction.content);

  for (const record of records) {
    const definition = definitions.get(record.id);
    if (!definition) {
      continue;
    }
    const contents = record.instructions.instructionIds
      .map((id) => instructionContents.get(id))
      .filter((content): content is string => content !== undefined);
    writeAgentInstructionDocument(definition, contents, false);
  }
}

import os from 'node:os';
import type { CreateInstructionInput, Instruction } from '@dhzh/foundry-shared';

import {
  detachInstructionFromAgents,
  syncInstructionToAgents,
} from '../agents/detach';
import type { FoundryStorage } from '../../storage/store';
import { InstructionNotFoundError } from './contracts';
import {
  createInstruction,
  getInstruction,
  listInstructions,
  removeInstructionFile,
  updateInstruction,
} from './repository';

export class InstructionsService {
  constructor(
    private readonly storage: FoundryStorage,
    private readonly homeDirectory = os.homedir(),
  ) {}

  list(): Instruction[] {
    return listInstructions(this.storage);
  }

  get(id: string): Instruction {
    const instruction = getInstruction(id, this.storage);
    if (!instruction) {
      throw new InstructionNotFoundError(id);
    }
    return instruction;
  }

  create(input: CreateInstructionInput): Instruction {
    return createInstruction(input, this.storage);
  }

  update(id: string, input: CreateInstructionInput): Instruction {
    return this.storage.transaction(() => {
      const instruction = updateInstruction(id, input, this.storage);
      if (!instruction) {
        throw new InstructionNotFoundError(id);
      }
      syncInstructionToAgents(this.storage, instruction, this.homeDirectory);
      return instruction;
    });
  }

  delete(id: string): Instruction {
    return this.storage.transaction(() => {
      const instruction = getInstruction(id, this.storage);
      if (!instruction) {
        throw new InstructionNotFoundError(id);
      }
      detachInstructionFromAgents(this.storage, id, this.homeDirectory);
      if (removeInstructionFile(id, this.storage) === 'missing') {
        throw new InstructionNotFoundError(id);
      }
      return instruction;
    });
  }
}

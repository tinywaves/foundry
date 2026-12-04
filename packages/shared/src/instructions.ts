export interface Instruction {
  id: string;
  name: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreateInstructionInput {
  name: string;
  content: string;
}

const instructionNameCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

export function compareInstructionNames(left: string, right: string): number {
  return instructionNameCollator.compare(left, right);
}

import type { AgentRecord } from '@dhzh/foundry-shared';

import type { ProviderInput } from '../features/providers/contracts';

export const STORAGE_FORMAT_VERSION = 1;
export interface ProviderRecord extends ProviderInput {
  id: string;
  status: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}
export interface Collections {
  agents: AgentRecord;
  providers: ProviderRecord;
}

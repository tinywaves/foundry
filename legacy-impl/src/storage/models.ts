import type { AgentRecord } from '@dhzh/foundry-shared';

export const STORAGE_FORMAT_VERSION = 1;

export interface Collections {
  agents: AgentRecord;
}

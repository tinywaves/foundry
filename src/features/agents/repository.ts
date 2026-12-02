import type { AgentRecord } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';

export function defaultAgentRecord(id: string): AgentRecord {
  const now = Date.now();
  return {
    id,
    instructions: { instructionIds: [], enabled: false, createdAt: now, updatedAt: now },
  };
}

export function listAgentRecords(storage: FoundryStorage): AgentRecord[] {
  return storage.all('agents');
}

export function getAgentRecord(
  storage: FoundryStorage,
  id: string,
): AgentRecord | undefined {
  return storage.get('agents', id);
}

export function saveAgentRecord(
  storage: FoundryStorage,
  record: AgentRecord,
): AgentRecord {
  storage.put('agents', record);
  return record;
}

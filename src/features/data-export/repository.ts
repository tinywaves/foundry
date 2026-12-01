import type { FoundryData } from '@dhzh/foundry-shared';

import type { FoundryStorage } from '../../storage/store';
import { agentRegistry } from '../../agents/registry';
import { listInstructions } from '../instructions/repository';

export function readExportData(storage: FoundryStorage): FoundryData {
  return storage.transaction(() => {
    const supportedAgentIds = new Set(agentRegistry.list().map(({ id }) => id));
    return {
      settings: storage.readSettings(),
      instructions: listInstructions(storage),
      agents: storage.all('agents')
        .filter(({ id }) => supportedAgentIds.has(id))
        .toSorted((left, right) => left.id.localeCompare(right.id)),
    };
  });
}

import type { AgentCapabilities } from '@dhzh/foundry-shared';
import { agentRegistry, describeCapabilities, displayHomePath, resolveHomePath } from '../../agents/registry';
import type { AgentRegistry } from '../../agents/registry';

export interface AgentDefinition {
  id: string;
  name: string;
  icon: string;
  instructionFile: string;
  filePath: string;
  capabilities: AgentCapabilities;
}

export function getAgentDefinitions(
  homeDirectory: string,
  registry: AgentRegistry = agentRegistry,
): AgentDefinition[] {
  return registry.list().map((adapter) => ({
    id: adapter.id,
    name: adapter.name,
    icon: adapter.icon.name,
    instructionFile: displayHomePath(adapter.capabilities.instructions.file),
    filePath: resolveHomePath(homeDirectory, adapter.capabilities.instructions.file),
    capabilities: describeCapabilities(adapter),
  }));
}

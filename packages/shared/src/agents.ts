export interface AgentCapabilities {
  instructions: { file: string };
  skills?: { directory: string };
}

export interface Agent {
  id: string;
  name: string;
  icon: string;
  capabilities: AgentCapabilities;
  instructionFile: string;
  enabled: boolean;
  instructionIds: string[];
}

export interface AgentInstructionsRecord {
  instructionIds: string[];
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AgentRecord {
  id: string;
  instructions: AgentInstructionsRecord;
  skills?: AgentSkillsRecord;
}

export interface AgentSkillsRecord {
  skillNames: string[];
  createdAt: number;
  updatedAt: number;
}

export interface AgentSkillSummary {
  directoryName: string;
  name: string;
  description: string;
  isManaged: boolean;
  // The direct target of a symbolic-link skill.
  originPath?: string;
}

export interface DeleteAgentSkillResult {
  agentId: string;
  directoryName: string;
  kind: 'link' | 'file' | 'directory';
}

export interface UpdateAgentInstructionsInput {
  instructionIds: string[];
}

export interface UpdateAgentEnabledInput {
  enabled: boolean;
}

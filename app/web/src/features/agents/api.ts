import type {
  Agent,
  AgentSkillDetail,
  AgentSkillSummary,
  DeleteAgentSkillResult,
  Skill,
} from '@dhzh/foundry-shared';

const agentsPath = '/api/agents';

export class AgentApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AgentApiError';
  }
}

export function listAgents(signal?: AbortSignal): Promise<Agent[]> {
  return requestJson<Agent[]>(agentsPath, { signal });
}

export function listInstalledAgentSkills(
  agentId: string,
  signal?: AbortSignal,
): Promise<AgentSkillSummary[]> {
  return requestJson<AgentSkillSummary[]>(
    `${agentsPath}/${encodeURIComponent(agentId)}/skills`,
    { signal },
  );
}

export function getInstalledAgentSkill(
  agentId: string,
  directoryName: string,
  signal?: AbortSignal,
): Promise<AgentSkillDetail> {
  return requestJson<AgentSkillDetail>(
    `${agentsPath}/${encodeURIComponent(agentId)}/skills/${encodeURIComponent(directoryName)}`,
    { signal },
  );
}

export function bringInAgentSkill(
  agentId: string,
  directoryName: string,
): Promise<Skill> {
  return requestJson<Skill>(
    `${agentsPath}/${encodeURIComponent(agentId)}/skills/${encodeURIComponent(directoryName)}/bring-in`,
    { method: 'POST' },
  );
}

export function deleteInstalledAgentSkill(
  agentId: string,
  directoryName: string,
): Promise<DeleteAgentSkillResult> {
  return requestJson<DeleteAgentSkillResult>(
    `${agentsPath}/${encodeURIComponent(agentId)}/skills/${encodeURIComponent(directoryName)}`,
    { method: 'DELETE' },
  );
}

export const agentSkillsQueryKey = (agentId: string | null) =>
  ['agents', agentId, 'skills'] as const;

export const agentSkillDetailQueryKey = (
  agentId: string,
  directoryName: string,
) => ['agents', agentId, 'skills', directoryName] as const;

export const batchInstalledSkillsMutationKey = (agentId: string) =>
  ['agent-skills-batch', agentId] as const;

export function updateAgentInstructions(
  agentId: string,
  instructionIds: string[],
): Promise<Agent> {
  return requestJson<Agent>(agentPath(agentId, 'instructions'), {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ instructionIds }),
  });
}

export function updateAgentEnabled(
  agentId: string,
  isEnabled: boolean,
): Promise<Agent> {
  return requestJson<Agent>(agentPath(agentId, 'enabled'), {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ enabled: isEnabled }),
  });
}

export function reapplyAgent(agentId: string): Promise<Agent> {
  return requestJson<Agent>(agentPath(agentId, 'reapply'), {
    method: 'POST',
  });
}

function agentPath(agentId: string, action: string): string {
  return `${agentsPath}/${encodeURIComponent(agentId)}/${action}`;
}

async function requestJson<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const error = await readError(response);
    throw new AgentApiError(error.code, error.message);
  }
  return response.json() as Promise<T>;
}

async function readError(
  response: Response,
): Promise<{ code: string; message: string }> {
  try {
    const payload = await response.json() as {
      error?: { code?: string; message?: string };
    };
    return {
      code: payload.error?.code ?? 'AGENT_REQUEST_FAILED',
      message: payload.error?.message
        ?? `Request failed with status ${response.status}`,
    };
  } catch {
    return {
      code: 'AGENT_REQUEST_FAILED',
      message: `Request failed with status ${response.status}`,
    };
  }
}

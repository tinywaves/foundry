import type {
  CreateSkillInput,
  ImportSkillInput,
  ImportSkillUrlInput,
  ImportSkillsResult,
  Skill,
  SkillAssignment,
  SkillAssignments,
  SkillDetail,
  SkillFileNode,
} from '@dhzh/foundry-shared';

export class SkillApiError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'SkillApiError';
  }
}

async function requestSkillJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    const payload = await response.json() as {
      error?: { code?: string; message?: string };
    };
    throw new SkillApiError(
      payload.error?.code ?? 'SKILL_REQUEST_FAILED',
      payload.error?.message ?? `Request failed with status ${response.status}`,
    );
  }
  return response.status === 204 ? (undefined as T) : (response.json() as Promise<T>);
}

export function listSkills(signal?: AbortSignal): Promise<Skill[]> {
  return requestSkillJson('/api/skills', { signal });
}

export function getSkill(name: string, signal?: AbortSignal): Promise<SkillDetail> {
  return requestSkillJson(`/api/skills/${encodeURIComponent(name)}`, { signal });
}

export function createSkill(input: CreateSkillInput): Promise<Skill> {
  return requestSkillJson('/api/skills', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function importLocalSkill(input: ImportSkillInput): Promise<ImportSkillsResult> {
  return requestSkillJson('/api/skills/import/local', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function importUrlSkill(input: ImportSkillUrlInput): Promise<ImportSkillsResult> {
  return requestSkillJson('/api/skills/import/url', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function updateSkill(name: string, input: CreateSkillInput): Promise<Skill> {
  return requestSkillJson(`/api/skills/${encodeURIComponent(name)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function deleteSkill(name: string): Promise<void> {
  return requestSkillJson(`/api/skills/${encodeURIComponent(name)}`, { method: 'DELETE' });
}

export function listSkillAssignments(signal?: AbortSignal): Promise<SkillAssignments> {
  return requestSkillJson('/api/skills/agents/assignments', { signal });
}

export function updateSkillAssignment(name: string, agentId: string, isAssigned: boolean): Promise<SkillAssignment> {
  return requestSkillJson(`/api/skills/${encodeURIComponent(name)}/agents/${encodeURIComponent(agentId)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ assigned: isAssigned }),
  });
}

export const skillsQueryKey = ['skills'] as const;
export const skillQueryKey = (name: string) => ['skills', name] as const;
export const skillAssignmentsQueryKey = ['skills', 'agents', 'assignments'] as const;
export function saveSkillFiles(name: string, files: SkillFileNode[]): Promise<SkillDetail> {
  return requestSkillJson(`/api/skills/${encodeURIComponent(name)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ files }),
  });
}

export const batchAssignmentMutationKey = ['skill-batch-assignment'] as const;
export const batchDeleteMutationKey = ['skill-batch-delete'] as const;

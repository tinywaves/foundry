import type { CreateSkillInput, Skill } from '@dhzh/foundry-shared';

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
  return response.json() as Promise<T>;
}

export function listSkills(signal?: AbortSignal): Promise<Skill[]> {
  return requestSkillJson('/api/skills', { signal });
}

export function getSkill(name: string, signal?: AbortSignal): Promise<Skill> {
  return requestSkillJson(`/api/skills/${encodeURIComponent(name)}`, { signal });
}

export function createSkill(input: CreateSkillInput): Promise<Skill> {
  return requestSkillJson('/api/skills', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export const skillsQueryKey = ['skills'] as const;
export const skillQueryKey = (name: string) => ['skills', name] as const;

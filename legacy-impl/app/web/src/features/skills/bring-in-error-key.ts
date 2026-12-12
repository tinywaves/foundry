import { AgentApiError } from '@/features/agents/api';

import { importErrorKeys } from './import-error-keys';

export function bringInErrorKey(error: unknown): string {
  if (!(error instanceof AgentApiError)) {
    return 'skills.bringInError';
  }
  if (error.code === 'SKILL_LINK_CONFLICT') {
    return 'skills.linkConflict';
  }
  if (error.code === 'SKILL_ALREADY_MANAGED') {
    return 'skills.bringInManaged';
  }
  return importErrorKeys[error.code] ?? 'skills.bringInError';
}

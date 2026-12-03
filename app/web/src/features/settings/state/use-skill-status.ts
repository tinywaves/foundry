import { useQuery } from '@tanstack/react-query';

import { getSkillStatus } from '../api';

export const skillStatusQueryKey = ['skill-status'] as const;

export function useSkillStatus() {
  return useQuery({
    queryKey: skillStatusQueryKey,
    queryFn: ({ signal }) => getSkillStatus(signal),
    retry: false,
  });
}

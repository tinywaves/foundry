import { queryOptions, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { definitions } from '@foundry/contracts';
import type { SettingKey, SettingChange } from '@foundry/contracts';
import { useToast } from '@astryxdesign/core/Toast';
import { client } from '../../app/client';

export const settingsQuery = queryOptions({
  queryKey: ['settings'],
  queryFn: () => client.settings.list(),
  staleTime: Infinity,
  retry: false,
});
export function useSettings() {
  const query = useQuery(settingsQuery);
  function value(key: SettingKey) {
    return query.data?.find((item) => item.key === key)?.value ?? definitions[key].defaultValue;
  }
  return { query, value };
}

export function useSaveSetting() {
  const cache = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (change: SettingChange) => client.settings.set(change),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: settingsQuery.queryKey });
    },
    onError: () => toast({ type: 'error', body: 'Could not save the setting. Please try again.' }),
  });
}

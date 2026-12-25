import { systemProxy } from '@foundry/contracts';
import type { ProviderSummary } from '@foundry/contracts';
import { queryOptions, useQueries, useQuery } from '@tanstack/react-query';
import { client } from '#app/data/client';
import { useSetting } from '#app/data/settings';

function modelQuery(providerId: string, proxy: string) {
  return queryOptions({
    queryKey: ['providers', providerId, 'models', proxy],
    queryFn: () => client.providers.models(providerId),
    networkMode: 'always',
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useProviderModels(providers: ProviderSummary[], selected?: ProviderSummary) {
  const proxy = useSetting(systemProxy);
  const queries = useQueries({ queries: providers.map(({ id }) => modelQuery(id, proxy)) });
  return selected && queries[providers.indexOf(selected)];
}

export function useActiveProviderModels(providerId: string) {
  const proxy = useSetting(systemProxy);
  return useQuery({ ...modelQuery(providerId, proxy), refetchOnMount: 'always' });
}

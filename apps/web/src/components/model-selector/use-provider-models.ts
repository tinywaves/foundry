import type { ProviderSummary } from '@foundry/contracts';
import { queryOptions, useQueries, useQuery } from '@tanstack/react-query';
import { client } from '../../app/client';

function modelQuery(providerId: string) {
  return queryOptions({
    queryKey: ['providers', providerId, 'models'],
    queryFn: () => client.providers.models(providerId),
    networkMode: 'always',
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useProviderModels(providers: ProviderSummary[], selected?: ProviderSummary) {
  const queries = useQueries({ queries: providers.map(({ id }) => modelQuery(id)) });
  return selected && queries[providers.indexOf(selected)];
}

export function useActiveProviderModels(providerId: string) {
  return useQuery({ ...modelQuery(providerId), refetchOnMount: 'always' });
}

import { queryOptions, useQuery } from '@tanstack/react-query';
import { client } from './client';

export const sourceQuery = queryOptions({
  queryKey: ['sources'],
  queryFn: () => client.sources.list(),
  networkMode: 'always',
  retry: false,
  staleTime: Infinity,
});

export function useSources() {
  const query = useQuery(sourceQuery);
  const current = query.data?.sources.find((entry) => entry.id === query.data.active);
  return { ...query, current };
}

import { queryOptions } from '@tanstack/react-query';
import { client } from './client';

export const providerList = queryOptions({
  queryKey: ['providers', 'list'],
  queryFn: () => client.providers.list(),
  networkMode: 'always',
  retry: false,
});

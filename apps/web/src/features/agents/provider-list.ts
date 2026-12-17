import { queryOptions } from '@tanstack/react-query';
import { client } from '../../app/client';

export const providerList = queryOptions({
  queryKey: ['providers', 'list'],
  queryFn: () => client.providers.list(),
  networkMode: 'always',
  retry: false,
});

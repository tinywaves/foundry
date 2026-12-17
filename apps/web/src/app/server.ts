import { useEffect } from 'react';
import { sitesModel } from '@foundry/contracts';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { client, queryClient } from './client';
import { providerList } from './provider-list';
import { settingsQuery } from './settings';

// Loopback requests still work when the browser has no internet connection.
const local = { networkMode: 'always', retry: false } as const;

export const connectionQuery = queryOptions({
  ...local,
  queryKey: ['server', 'ping'],
  queryFn: () => client.ping(),
  refetchOnMount: false,
  retryOnMount: false,
});

export const serverInfoQuery = queryOptions({
  ...local,
  queryKey: ['server', 'info'],
  queryFn: () => client.server.info(),
  gcTime: 0,
});

export function subscribeToUpdates() {
  return client.subscribe(
    (event) => {
      if (!event || event.type === 'providers.changed') {
        void queryClient.invalidateQueries({ queryKey: ['providers'] });
      } else if (event.key === sitesModel) {
        void queryClient.invalidateQueries({ queryKey: providerList.queryKey });
      }
      if (!event || event.type === 'settings.changed') {
        void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
      }
    },
    (isOpen) => {
      // Check reachability on stream errors. A reopened stream may belong to a new server.
      const queryKey = isOpen ? serverInfoQuery.queryKey : connectionQuery.queryKey;
      void queryClient.invalidateQueries({ queryKey });
    },
  );
}

export function useLiveUpdates() {
  const { isSuccess } = useQuery({
    ...connectionQuery,
    refetchInterval: (query) => (query.state.status === 'error' ? 5000 : 30_000),
  });
  // A proxy can leave an event stream stalled or permanently closed after a restart.
  useEffect(() => {
    if (isSuccess) {
      return subscribeToUpdates();
    }
  }, [isSuccess]);
}

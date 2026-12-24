import { useEffect } from 'react';
import { sitesModel } from '@foundry/contracts';
import { client, queryClient } from './client';
import { providerList } from './provider-list';
import { settingsQuery } from './settings';

export function subscribeToUpdates() {
  return client.subscribe((event) => {
    if (!event || event.type === 'providers.changed') {
      void queryClient.invalidateQueries({ queryKey: ['providers'] });
    } else if (event.key === sitesModel) {
      void queryClient.invalidateQueries({ queryKey: providerList.queryKey });
    }
    if (!event || event.type === 'settings.changed') {
      void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
    }
  });
}

export function useLiveUpdates() {
  useEffect(subscribeToUpdates, []);
}

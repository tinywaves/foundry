import { useEffect } from 'react';
import { sitesModel } from '@foundry/contracts';
import { client, queryClient } from './client';
import { providerList } from './provider-list';
import { settingsQuery } from './settings';

export function refreshWorkspace() {
  void queryClient.invalidateQueries({ queryKey: ['providers'] });
  void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
}

export function subscribeToUpdates() {
  return client.subscribe((event) => {
    void queryClient.invalidateQueries({ queryKey: ['backup', 'summary'] });
    if (!event || event.type === 'backup.restored') {
      refreshWorkspace();
      return;
    }
    if (event.type === 'providers.changed') {
      void queryClient.invalidateQueries({ queryKey: ['providers'] });
    } else if (event.key === sitesModel) {
      void queryClient.invalidateQueries({ queryKey: providerList.queryKey });
    }
    if (event.type === 'settings.changed') {
      void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
    }
  });
}

export function useLiveUpdates() {
  useEffect(subscribeToUpdates, []);
}

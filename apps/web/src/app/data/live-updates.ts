import { useEffect } from 'react';
import { sitesModel, sourceTarget } from '@foundry/contracts';
import { client, pageSource, queryClient } from './client';
import { providerList } from './provider-list';
import { settingsQuery } from './settings';

export function refreshWorkspace() {
  void queryClient.invalidateQueries({ queryKey: ['providers'] });
  void queryClient.invalidateQueries({ queryKey: settingsQuery.queryKey });
}

export function subscribeToUpdates() {
  return client.subscribe((event) => {
    if (!event || event.type === 'sources.changed') {
      void queryClient.invalidateQueries({ queryKey: ['sources'] });
      if (!event && pageSource) {
        void client.sources.list().then(({ active, sources }) => {
          const current = sources.find((entry) => entry.id === active);
          if (!current || sourceTarget(active, current) !== pageSource) {
            location.reload();
          }
        }).catch(() => queryClient.invalidateQueries({ queryKey: ['sources'] }));
      }
      if (event?.reload) {
        location.reload();
        return;
      }
    }
    void queryClient.invalidateQueries({ queryKey: ['backup', 'summary'] });
    if (!event || event.type === 'backup.restored') {
      refreshWorkspace();
      return;
    }
    if (event.type === 'providers.changed') {
      void queryClient.invalidateQueries({ queryKey: ['providers'] });
    } else if (event.type === 'settings.changed' && event.key === sitesModel) {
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

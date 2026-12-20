import { providerPreview, systemProxy } from '@foundry/contracts';
import type { ProviderPreview, ProviderModel } from '@foundry/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { client } from '../../../../app/client';
import { useSetting } from '../../../../app/settings';

interface Preview {
  input: ProviderPreview;
  status: 'loading' | 'ready' | 'error';
  models: ProviderModel[];
}

export function useRemoteModels({ providerId, protocol, baseUrl, apiKey }: ProviderPreview) {
  const proxy = useSetting(systemProxy);
  // Keep the draft key out of query keys and the shared cache.
  const input = useMemo(
    () => providerPreview.safeParse({ providerId, protocol, baseUrl, apiKey }).data,
    [providerId, protocol, baseUrl, apiKey],
  );
  const [preview, setPreview] = useState<Preview>();
  const refreshRef = useRef<() => void>(null);

  useEffect(() => {
    if (!input) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const load = async () => {
      setPreview((previous) => ({
        input,
        status: 'loading',
        models: previous?.input === input ? previous.models : [],
      }));
      try {
        const { models, remoteAvailable } = await client.providers.previewModels(input, signal);
        if (!signal.aborted) {
          setPreview({ input, status: remoteAvailable ? 'ready' : 'error', models });
        }
      } catch {
        if (!signal.aborted) {
          setPreview({ input, status: 'error', models: [] });
        }
      }
    };
    const timer = setTimeout(load, 500);
    refreshRef.current = () => {
      clearTimeout(timer);
      void load();
    };
    return () => {
      refreshRef.current = null;
      clearTimeout(timer);
      controller.abort();
    };
  }, [input, proxy]);

  const current = preview?.input === input ? preview : undefined;
  return {
    models: current?.models ?? [],
    status: current?.status ?? 'idle',
    canRefresh: Boolean(input),
    refresh: () => refreshRef.current?.(),
  };
}

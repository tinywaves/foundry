import { providerPreview } from '@foundry/contracts';
import type { ProviderPreview, ProviderModel } from '@foundry/contracts';
import { useEffect, useMemo, useState } from 'react';
import { client } from '../../../app/client';

interface Preview {
  input: ProviderPreview;
  status: 'ready' | 'error';
  models: ProviderModel[];
}

export function useRemoteModels({ providerId, protocol, baseUrl, apiKey }: ProviderPreview) {
  // Keep the draft key out of query keys and the shared cache.
  const input = useMemo(
    () => providerPreview.safeParse({ providerId, protocol, baseUrl, apiKey }).data,
    [providerId, protocol, baseUrl, apiKey],
  );
  const [preview, setPreview] = useState<Preview>();

  useEffect(() => {
    if (!input) {
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { models, remoteAvailable } = await client.providers.previewModels(input, controller.signal);
        if (!controller.signal.aborted) {
          setPreview({ input, status: remoteAvailable ? 'ready' : 'error', models });
        }
      } catch {
        if (!controller.signal.aborted) {
          setPreview({ input, status: 'error', models: [] });
        }
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [input]);

  return preview && preview.input === input ? preview : { status: input ? 'loading' : 'idle', models: [] };
}

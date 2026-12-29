import { d1Credentials } from '@foundry/contracts';
import type { D1Credentials, D1Database } from '@foundry/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { client } from '#app/data/client';

interface Lookup {
  credentials: D1Credentials;
  result?: D1Database[] | 'failed';
}

export function useD1Databases({ accountId, apiToken }: D1Credentials) {
  const credentials = useMemo(() => d1Credentials.safeParse({ accountId, apiToken }).data, [accountId, apiToken]);
  const [lookup, setLookup] = useState<Lookup>();
  const refreshRef = useRef<() => void>(null);

  useEffect(() => {
    if (!credentials) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const load = async () => {
      setLookup({ credentials });
      let result: Lookup['result'];
      try {
        result = await client.sources.d1Databases(credentials, signal);
      } catch {
        result = 'failed';
      }
      if (!signal.aborted) {
        setLookup({ credentials, result });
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
  }, [credentials]);

  const current = lookup?.credentials === credentials ? lookup : undefined;
  return {
    databases: current?.result === 'failed' ? [] : current?.result,
    hasError: current?.result === 'failed',
    isLoading: !!current && !current.result,
    canLoad: !!credentials,
    refresh: () => refreshRef.current?.(),
  };
}

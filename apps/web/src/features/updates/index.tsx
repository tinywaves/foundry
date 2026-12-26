import { betaUpdates, systemProxy } from '@foundry/contracts';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useSettings } from '#app/data/settings';
import { UpdateContext } from './use-updates';
import type { UpdateState } from './use-updates';

export function UpdateProvider({ children }: { children: ReactNode }) {
  const updates = (globalThis as Window & typeof globalThis).foundryDesktop?.updates;
  const [state, setState] = useState<UpdateState>({ status: 'idle' });
  const settings = useSettings().data;
  const beta = settings?.[betaUpdates];
  const proxy = settings?.[systemProxy];
  useEffect(() => updates?.subscribe(setState), [updates]);
  useEffect(() => {
    if (beta && proxy) {
      updates?.configure(beta === 'on', proxy === 'on');
    }
  }, [updates, beta, proxy]);

  return (
    <UpdateContext value={updates ? { updates, state } : undefined}>
      {children}
    </UpdateContext>
  );
}

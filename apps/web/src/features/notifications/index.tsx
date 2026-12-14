import type { ReactNode } from 'react';
import { ToastViewport, useToast } from '@astryxdesign/core/Toast';
import type { ToastPosition } from '@astryxdesign/core/Toast';
import { inAppPosition } from '@foundry/contracts';
import { useSetting } from '../../app/settings';
import { InAppToastContext } from './use-notifications';

const positions = {
  'top-left': 'topStart',
  'top-right': 'topEnd',
  'bottom-left': 'bottomStart',
  'bottom-right': 'bottomEnd',
} as const satisfies Record<string, ToastPosition>;

function InAppProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  return <InAppToastContext value={toast}>{children}</InAppToastContext>;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const position = useSetting(inAppPosition);
  return (
    <ToastViewport position={positions[position]}>
      <InAppProvider>{children}</InAppProvider>
    </ToastViewport>
  );
}

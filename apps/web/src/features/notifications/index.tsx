import type { ReactNode } from 'react';
import { LayerProvider } from '@astryxdesign/core/Layer';
import type { ToastPosition } from '@astryxdesign/core/Toast';
import { inAppPosition } from '@foundry/contracts';
import { useSetting } from '#app/data/settings';

const positions = {
  'top-left': 'topStart',
  'top-right': 'topEnd',
  'bottom-left': 'bottomStart',
  'bottom-right': 'bottomEnd',
} as const satisfies Record<string, ToastPosition>;

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const position = useSetting(inAppPosition);
  return <LayerProvider toast={{ position: positions[position] }}>{children}</LayerProvider>;
}

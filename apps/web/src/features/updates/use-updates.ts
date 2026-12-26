import { createContext, use } from 'react';
import type { DesktopUpdates, UpdateState } from '../../../../desktop-updates';

export type { DesktopUpdates, UpdateState } from '../../../../desktop-updates';

export const UpdateContext = createContext<{ updates: DesktopUpdates; state: UpdateState } | undefined>(undefined);
UpdateContext.displayName = 'UpdateContext';

export function useUpdates() {
  return use(UpdateContext);
}

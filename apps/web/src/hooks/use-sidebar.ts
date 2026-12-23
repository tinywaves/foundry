import { createContext, use } from 'react';

export type SidebarState = 'expanded' | 'collapsed' | 'preview';

export const SidebarContext = createContext<{
  state: SidebarState;
  toggleSidebar: () => void;
  setPreview: (isPreview: boolean) => void;
} | null>(null);
SidebarContext.displayName = 'SidebarContext';

export function useSidebar() {
  const context = use(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider.');
  }
  return context;
}

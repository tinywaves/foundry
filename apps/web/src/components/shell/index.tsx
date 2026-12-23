import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SidebarInset, SidebarProvider } from '#components/ui/sidebar';
import { Navigation } from './navigation';
import './titlebar.css';

export default function Shell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="
          sr-only
          focus-visible:not-sr-only focus-visible:fixed focus-visible:top-1
          focus-visible:left-[calc(var(--window-controls-width)+0.5rem)]
          focus-visible:z-50 focus-visible:rounded-md focus-visible:bg-primary
          focus-visible:px-3 focus-visible:py-2
          focus-visible:text-primary-foreground
        "
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        {t('shell.navigation.skipToContent')}
      </a>
      <Navigation />
      <SidebarInset id="main-content" tabIndex={-1}>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

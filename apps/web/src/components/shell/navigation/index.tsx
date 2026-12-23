import { toggleSidebarShortcut } from '@foundry/contracts';
import { normalizeHotkey, useHotkey } from '@tanstack/react-hotkeys';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMatch } from 'react-router';
import { Sidebar, SidebarContent, SidebarHeader, SidebarTrigger } from '#components/ui/sidebar';
import { useSidebar } from '#hooks/use-sidebar';
import { useSettings } from '../../../app/settings';
import { NavigationFooter } from './footer';
import { MainMenu } from './main-menu';
import { minimumSidebarWidth, SidebarRail } from './sidebar-rail';

export function Navigation() {
  const { t } = useTranslation();
  const { state, toggleSidebar, setPreview } = useSidebar();
  const sidebarRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(minimumSidebarWidth);
  const [serverOpen, setServerOpen] = useState(false);
  const settingsOpen = useMatch('/settings/*');
  const shortcut = useSettings().data?.[toggleSidebarShortcut];
  useHotkey(
    shortcut && shortcut !== 'off' ? normalizeHotkey(shortcut) : null,
    toggleSidebar,
    {
      enabled: !settingsOpen && !serverOpen,
      ignoreInputs: true,
      ignoreDefaultPrevented: true,
      requireReset: true,
    },
  );

  function handleServerOpenChange(isOpen: boolean) {
    setServerOpen(isOpen);
    // Leaving the sidebar for the popover defers dismissal until the popover closes.
    if (!isOpen && !sidebarRef.current?.matches(':hover')) {
      setPreview(false);
    }
  }

  return (
    <>
      {state === 'collapsed' && (
        <button
          type="button"
          data-slot="sidebar-edge"
          aria-controls="app-sidebar"
          aria-expanded={false}
          className="group/edge absolute inset-y-0 left-0 z-10 w-1.5"
          onPointerEnter={() => setPreview(true)}
          onClick={toggleSidebar}
        >
          <span
            className="
              pointer-events-none ml-2 rounded-md bg-popover px-3 py-2 text-sm
              text-nowrap text-popover-foreground opacity-0 shadow-md
              group-focus-visible/edge:opacity-100
            "
          >
            {t('shell.navigation.showSidebar')}
          </span>
        </button>
      )}
      <Sidebar
        ref={sidebarRef}
        id="app-sidebar"
        aria-label={t('shell.navigation.sidebar')}
        style={{ width }}
        onPointerLeave={(event) => {
          if (state === 'preview' && !serverOpen && !event.buttons && !event.currentTarget.querySelector(':focus-visible')) {
            setPreview(false);
          }
        }}
        onBlur={(event) => {
          if (state === 'preview' && !serverOpen && !event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) {
            setPreview(false);
          }
        }}
      >
        <SidebarHeader className="h-(--titlebar-height) justify-between">
          <img
            src="/favicon.png"
            alt="Foundry"
            draggable={false}
            className="ml-1 size-6 rounded-md select-none"
          />
          <SidebarTrigger
            aria-controls="app-sidebar"
            aria-label={t(state === 'expanded' ? 'shell.navigation.collapseSidebar' : 'shell.navigation.expandSidebar')}
          />
        </SidebarHeader>
        <SidebarContent>
          <MainMenu />
        </SidebarContent>
        <NavigationFooter isOpen={serverOpen} onOpenChange={handleServerOpenChange} />
        {state === 'expanded' && <SidebarRail width={width} onResize={setWidth} />}
      </Sidebar>
    </>
  );
}

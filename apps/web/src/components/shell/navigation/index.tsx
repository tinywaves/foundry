import { toggleSidebarShortcut } from '@foundry/contracts';
import { normalizeHotkey, useHotkey } from '@tanstack/react-hotkeys';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMatch } from 'react-router';
import { Sidebar, SidebarContent, SidebarHeader, SidebarTrigger } from '#components/ui/sidebar';
import { useSidebar } from '#hooks/use-sidebar';
import { useSettings } from '../../../app/settings';
import { MainMenu } from './main-menu';
import { SettingsButton } from './settings-button';
import { minimumSidebarWidth, SidebarRail } from './sidebar-rail';

export function Navigation() {
  const { t } = useTranslation();
  const { state, toggleSidebar, setPreview } = useSidebar();
  const [width, setWidth] = useState(minimumSidebarWidth);
  const settingsOpen = useMatch('/settings/*');
  const shortcut = useSettings().data?.[toggleSidebarShortcut];
  useHotkey(
    shortcut && shortcut !== 'off' ? normalizeHotkey(shortcut) : null,
    toggleSidebar,
    {
      enabled: !settingsOpen,
      ignoreInputs: true,
      ignoreDefaultPrevented: true,
      requireReset: true,
    },
  );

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
        id="app-sidebar"
        aria-label={t('shell.navigation.sidebar')}
        style={{ width }}
        onPointerLeave={(event) => {
          if (state === 'preview' && !event.buttons && !event.currentTarget.querySelector(':focus-visible')) {
            setPreview(false);
          }
        }}
        onBlur={(event) => {
          if (state === 'preview' && !event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) {
            setPreview(false);
          }
        }}
      >
        {state !== 'collapsed' && (
          <SidebarHeader className="h-(--titlebar-height)">
            <img
              src="/favicon.png"
              alt="Foundry"
              draggable={false}
              className="mr-auto ml-1 size-6 rounded-md select-none"
            />
            <SettingsButton />
            <SidebarTrigger
              aria-controls="app-sidebar"
              aria-label={t(state === 'expanded' ? 'shell.navigation.collapseSidebar' : 'shell.navigation.expandSidebar')}
            />
          </SidebarHeader>
        )}
        <SidebarContent>
          <MainMenu />
        </SidebarContent>
        {state === 'expanded' && <SidebarRail width={width} onResize={setWidth} />}
      </Sidebar>
    </>
  );
}

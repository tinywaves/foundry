// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { useAppShellMobile } from '@astryxdesign/core/AppShell';
import { Divider } from '@astryxdesign/core/Divider';
import {
  SideNav,
  SideNavCollapseButton,
  SideNavItem,
  SideNavSection,
  useSideNavRenderMode,
} from '@astryxdesign/core/SideNav';
import { StackItem, VStack } from '@astryxdesign/core/Stack';
import { toggleSidebarShortcut } from '@foundry/contracts';
import { normalizeHotkey, useHotkey } from '@tanstack/react-hotkeys';
import * as stylex from '@stylexjs/stylex';
import {
  PlusIcon as AddIcon,
  BookOpenIcon as BookIcon,
  BotIcon,
  SearchIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useLinkClickHandler, useMatch } from 'react-router';
import { useTranslation } from 'react-i18next';
import { providersPath, sitesPath } from '../../../app/paths';
import { useSettings } from '../../../app/settings';
import { WorkspaceSection } from '../workspace-section';
import { NavigationFooter } from './footer';
import { styles } from './index.stylex';

export function Navigation({ onOpenServer }: { onOpenServer: () => void }) {
  const { t } = useTranslation();
  const mode = useSideNavRenderMode();
  const isDrawer = mode === 'drawer';
  const [collapsed, setCollapsed] = useState(false);
  const [preview, setPreview] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  function toggleSidebar(isCollapsed: boolean) {
    setPreview(false);
    setCollapsed(isCollapsed);
  }
  const { toggleMobileNav } = useAppShellMobile();
  const settingsOpen = useMatch('/settings/*');
  const providersActive = useMatch(providersPath);
  const openProviders = useLinkClickHandler<Element>(providersPath);
  const sitesActive = useMatch(sitesPath);
  const openSites = useLinkClickHandler<Element>(sitesPath);
  const shortcut = useSettings().data?.[toggleSidebarShortcut];
  const isActive = mode === 'default' || mode === 'topbar';
  useHotkey(
    isActive && shortcut && shortcut !== 'off' ? normalizeHotkey(shortcut) : null,
    () => {
      if (mode === 'topbar') {
        toggleMobileNav();
      } else {
        toggleSidebar(!collapsed);
      }
    },
    {
      enabled: !settingsOpen && !serverOpen,
      ignoreInputs: true,
      ignoreDefaultPrevented: true,
      requireReset: true,
    },
  );
  const menu = (
    <>
      <SideNavSection title={t('shell.navigation.menu')} isHeaderHidden>
        <SideNavItem label={t('shell.navigation.newChat')} icon={AddIcon} href="#" />
        <SideNavItem label={t('shell.navigation.search')} icon={SearchIcon} href="#" />
        <SideNavItem label={t('shell.navigation.agents')} icon={BotIcon} collapsible>
          <SideNavItem
            label={t('shell.navigation.providers')}
            href={providersPath}
            onClick={openProviders}
            isSelected={providersActive !== null}
          />
        </SideNavItem>
        <SideNavItem label={t('shell.navigation.library')} icon={BookIcon} collapsible>
          <SideNavItem
            label={t('shell.navigation.sites')}
            href={sitesPath}
            onClick={openSites}
            isSelected={sitesActive !== null}
          />
        </SideNavItem>
      </SideNavSection>
      <Divider xstyle={!isDrawer && styles.desktopDivider} />
    </>
  );
  const workspaces = <WorkspaceSection isDrawer={isDrawer} />;
  const footer = (
    <NavigationFooter
      onOpenDialog={isDrawer ? onOpenServer : undefined}
      isOpen={serverOpen}
      onOpenChange={setServerOpen}
    />
  );

  const navigation = (
    <SideNav
      className={preview ? 'sidebar-preview' : undefined}
      xstyle={mode === 'default' && styles.desktopNav}
      collapsible={{ hasButton: false, isCollapsed: false, onCollapsedChange: toggleSidebar }}
      resizable={{ defaultWidth: 300, minWidth: 220, maxWidth: 420 }}
      topContent={isDrawer ? undefined : menu}
      footer={isDrawer ? undefined : footer}
    >
      {isDrawer
        ? (
            <VStack height="100%" gap={0}>
              {menu}
              <StackItem size="fill">
                <VStack isScrollable height="100%" gap={0}>
                  {workspaces}
                </VStack>
              </StackItem>
              {footer}
            </VStack>
          )
        : workspaces}
    </SideNav>
  );
  if (mode !== 'default') {
    return navigation;
  }

  const isHidden = collapsed && !preview && !serverOpen;
  return (
    <div
      {...stylex.props(styles.sidebar, collapsed && styles.floatingSidebar)}
      onPointerLeave={(event) => {
        if (preview && !event.buttons && !event.currentTarget.querySelector(':scope nav :focus-visible')) {
          setPreview(false);
        }
      }}
      onBlur={(event) => {
        if (preview
          && !event.currentTarget.contains(event.relatedTarget)
          && !event.currentTarget.matches(':hover')) {
          setPreview(false);
        }
      }}
    >
      <div className="titlebar-toggle" data-collapsed={collapsed}>
        <SideNavCollapseButton
          size="sm"
          collapsible={{ isCollapsed: collapsed, onCollapsedChange: toggleSidebar }}
        />
      </div>
      <div hidden={isHidden} {...stylex.props(styles.sidebar)}>
        {navigation}
      </div>
      {isHidden && (
        <button
          type="button"
          aria-label={t('shell.navigation.showSidebar')}
          {...stylex.props(styles.edge)}
          onPointerEnter={() => setPreview(true)}
          onClick={() => toggleSidebar(false)}
        />
      )}
    </div>
  );
}

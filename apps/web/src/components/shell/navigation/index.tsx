// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { Divider } from '@astryxdesign/core/Divider';
import {
  SideNav,
  SideNavCollapseButton,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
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

export function Navigation() {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const [preview, setPreview] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  function toggleSidebar(isCollapsed: boolean) {
    setPreview(false);
    setCollapsed(isCollapsed);
  }
  const settingsOpen = useMatch('/settings/*');
  const providersActive = useMatch(providersPath);
  const openProviders = useLinkClickHandler<Element>(providersPath);
  const sitesActive = useMatch(sitesPath);
  const openSites = useLinkClickHandler<Element>(sitesPath);
  const shortcut = useSettings().data?.[toggleSidebarShortcut];
  useHotkey(
    shortcut && shortcut !== 'off' ? normalizeHotkey(shortcut) : null,
    () => toggleSidebar(!collapsed),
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
      <Divider xstyle={styles.divider} />
    </>
  );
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
        <SideNav
          className={preview ? 'sidebar-preview' : undefined}
          xstyle={styles.nav}
          resizable={{ defaultWidth: 220, minWidth: 220, maxWidth: 420 }}
          topContent={menu}
          footer={<NavigationFooter isOpen={serverOpen} onOpenChange={setServerOpen} />}
        >
          <WorkspaceSection />
        </SideNav>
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

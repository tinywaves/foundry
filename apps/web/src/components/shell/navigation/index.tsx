// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { Divider } from '@astryxdesign/core/Divider';
import { Icon } from '@astryxdesign/core/Icon';
import { NavIcon } from '@astryxdesign/core/NavIcon';
import {
  SideNav,
  SideNavCollapseButton,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
  useSideNavRenderMode,
} from '@astryxdesign/core/SideNav';
import { StackItem, VStack } from '@astryxdesign/core/Stack';
import * as stylex from '@stylexjs/stylex';
import {
  PlusIcon as AddIcon,
  BookOpenIcon as BookIcon,
  SearchIcon,
  SparklesIcon,
} from 'lucide-react';
import { useState } from 'react';
import { AccountSection } from '../account-section';
import { WorkspaceSection } from '../workspace-section';
import { styles } from './index.stylex';

export function Navigation() {
  const mode = useSideNavRenderMode();
  const isDrawer = mode === 'drawer';
  const [collapsed, setCollapsed] = useState(false);
  const [preview, setPreview] = useState(false);
  function toggleSidebar(isCollapsed: boolean) {
    setPreview(false);
    setCollapsed(isCollapsed);
  }
  const menu = (
    <>
      <SideNavSection title="Menu" isHeaderHidden>
        <SideNavItem label="New chat" icon={AddIcon} href="#" />
        <SideNavItem label="Search" icon={SearchIcon} href="#" />
        <SideNavItem label="Library" icon={BookIcon} href="#" />
      </SideNavSection>
      <Divider xstyle={!isDrawer && styles.desktopDivider} />
    </>
  );
  const workspaces = <WorkspaceSection isDrawer={isDrawer} />;

  const hasTitlebarToggle = mode === 'default' && document.documentElement.dataset.titlebar === 'hidden';
  const toggle = (
    <SideNavCollapseButton
      size="sm"
      collapsible={{ isCollapsed: collapsed, onCollapsedChange: toggleSidebar }}
      xstyle={!hasTitlebarToggle && styles.collapseButton}
    />
  );
  const navigation = (
    <SideNav
      xstyle={mode === 'default' && styles.desktopNav}
      collapsible={{ hasButton: false, isCollapsed: false, onCollapsedChange: toggleSidebar }}
      resizable={{ defaultWidth: 300, minWidth: 220, maxWidth: 420 }}
      header={(
        <SideNavHeading
          className="shell-heading"
          heading="Foundry"
          icon={<NavIcon icon={<Icon icon={SparklesIcon} size="sm" />} />}
          headingHref="#"
        />
      )}
      topContent={isDrawer ? undefined : menu}
      footer={isDrawer ? undefined : <AccountSection />}
      footerIcons={isDrawer || hasTitlebarToggle ? undefined : toggle}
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
              <AccountSection />
            </VStack>
          )
        : workspaces}
    </SideNav>
  );
  if (mode !== 'default') {
    return navigation;
  }

  const isHidden = collapsed && !preview;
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
      {hasTitlebarToggle && <div className="titlebar-toggle">{toggle}</div>}
      <div hidden={isHidden} {...stylex.props(styles.sidebar)}>
        {navigation}
      </div>
      {isHidden && (
        <button
          type="button"
          aria-label="Show sidebar"
          {...stylex.props(styles.edge)}
          onPointerEnter={() => setPreview(true)}
          onClick={() => toggleSidebar(false)}
        />
      )}
    </div>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { useImperativeAlertDialog } from '@astryxdesign/core/AlertDialog';
import { useNavigate } from 'react-router';
import { panelPath } from './features/settings/panels';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Divider } from '@astryxdesign/core/Divider';
import { useContainerReveal } from '@astryxdesign/core/hooks';
import type { IconType } from '@astryxdesign/core/Icon';
import { Icon } from '@astryxdesign/core/Icon';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { NavIcon } from '@astryxdesign/core/NavIcon';
import {
  SideNav,
  SideNavCollapseButton,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
  useSideNavCollapse,
  useSideNavRenderMode,
} from '@astryxdesign/core/SideNav';
import { Stack, StackItem, VStack } from '@astryxdesign/core/Stack';
import type { StatusDotVariant } from '@astryxdesign/core/StatusDot';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { useToast } from '@astryxdesign/core/Toast';
import * as stylex from '@stylexjs/stylex';
import {
  PlusIcon as AddIcon,
  BookOpenIcon as BookIcon,
  BuildingIcon,
  CodeIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  CircleUserIcon as UserCircleIcon,
  UserIcon,
} from 'lucide-react';
import { useState } from 'react';
import { ConnectivityButton } from './connectivity-button';

type Conversation = {
  label: string;
  status: StatusDotVariant;
  statusLabel: string;
};

type Workspace = {
  name: string;
  icon: IconType;
  chats: Conversation[];
};

const WORKSPACES: Workspace[] = [
  {
    name: 'Personal',
    icon: UserIcon,
    chats: [
      {
        label: 'Weekend trip planning',
        status: 'success',
        statusLabel: 'Active',
      },
      {
        label: 'Recipe ideas for the week',
        status: 'neutral',
        statusLabel: 'Idle',
      },
      {
        label: 'Book recommendations',
        status: 'warning',
        statusLabel: 'Needs review',
      },
      { label: 'Home workout plan', status: 'neutral', statusLabel: 'Idle' },
    ],
  },
  {
    name: 'Acme Corp',
    icon: BuildingIcon,
    chats: [
      { label: 'Q3 roadmap draft', status: 'accent', statusLabel: 'In progress' },
      {
        label: 'Customer onboarding flow',
        status: 'success',
        statusLabel: 'Active',
      },
      {
        label: 'Pricing strategy review',
        status: 'warning',
        statusLabel: 'Needs review',
      },
      { label: 'Standup summary', status: 'neutral', statusLabel: 'Idle' },
    ],
  },
  {
    name: 'Open Source',
    icon: CodeIcon,
    chats: [
      {
        label: 'StyleX migration notes',
        status: 'accent',
        statusLabel: 'In progress',
      },
      {
        label: 'Skeleton loading states',
        status: 'success',
        statusLabel: 'Active',
      },
      { label: 'Accessibility audit', status: 'error', statusLabel: 'Blocked' },
      { label: 'Release notes v4.0', status: 'neutral', statusLabel: 'Idle' },
    ],
  },
];

const SELECTED_CHAT = 'StyleX migration notes';

const styles = stylex.create({
  desktopNav: {
    boxShadow: 'inset -1px 0 0 var(--color-border)',
  },
  // SideNav adds padding to its pinned regions and the scroll area.
  desktopDivider: {
    marginBlockEnd: 'calc(-1 * var(--spacing-2))',
  },
  desktopWorkspaces: {
    paddingBlock: 0,
  },
  expandedFooter: {
    marginBlockStart: 'calc(-1 * var(--spacing-1))',
  },
  collapseButton: {
    marginInline: 'var(--spacing-0-5)',
  },
});

function ConversationItem({
  label,
  status,
  statusLabel,
  isSelected,
}: {
  label: string;
  status: StatusDotVariant;
  statusLabel: string;
  isSelected?: boolean;
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // The options button stays mounted and in the tab order. It shows on hover,
  // on focus anywhere in the row, and under a coarse pointer, and stays shown
  // while its menu is open.
  const { getContainerProps, getContentRevealProps } = useContainerReveal();
  const showToast = useToast();
  const confirm = useImperativeAlertDialog();
  // Demo only: replace these toasts with the calls that act on the conversation.
  const demoAction = (verb: string) =>
    showToast({
      body: `Demo: ${label} would be ${verb} here`,
      uniqueID: `${verb}-${label}`,
    });

  return (
    <Stack {...getContainerProps({ forceState: isMenuOpen ? 'active' : undefined })}>
      <SideNavItem
        label={label}
        href="#"
        isSelected={isSelected}
        endContent={<StatusDot variant={status} label={statusLabel} />}
        actions={(
          <span {...getContentRevealProps()}>
            <MoreMenu
              size="sm"
              label="Conversation options"
              onOpenChange={setIsMenuOpen}
              items={[
                { label: 'Pin', onClick: () => demoAction('pinned') },
                { label: 'Rename', onClick: () => demoAction('renamed') },
                { label: 'Archive', onClick: () => demoAction('archived') },
                {
                  label: 'Delete',
                  onClick: () =>
                    confirm.show({
                      title: `Delete ${label}?`,
                      description: 'This demo won\'t delete anything.',
                      actionLabel: 'Delete',
                      onAction: () => {
                        confirm.hide();
                        demoAction('deleted');
                      },
                    }),
                },
              ]}
            />
          </span>
        )}
      />
      {confirm.element}
    </Stack>
  );
}

function AccountSection() {
  const navigate = useNavigate();
  const { isCollapsible, isCollapsed } = useSideNavCollapse();
  return (
    <VStack gap={0} width="100%" xstyle={isCollapsible && !isCollapsed && styles.expandedFooter}>
      <Divider />
      <SideNavSection title="Account" isHeaderHidden>
        <SideNavItem
          label="Settings"
          icon={SettingsIcon}
          onClick={() => void navigate(panelPath('appearance'))}
        />
        <SideNavItem label="Sarah Chen" icon={UserCircleIcon} href="#" />
      </SideNavSection>
    </VStack>
  );
}

function ShellNavigation() {
  const mode = useSideNavRenderMode();
  const isDrawer = mode === 'drawer';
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
  const workspaces = (
    <SideNavSection
      title="Workspaces"
      isHeaderHidden
      xstyle={!isDrawer && styles.desktopWorkspaces}
    >
      {WORKSPACES.map((workspace) => (
        <SideNavItem
          key={workspace.name}
          label={workspace.name}
          icon={workspace.icon}
          collapsible={{ defaultIsCollapsed: false }}
        >
          <VStack gap={0.5}>
            {workspace.chats.map((chat) => (
              <ConversationItem
                key={chat.label}
                label={chat.label}
                status={chat.status}
                statusLabel={chat.statusLabel}
                isSelected={chat.label === SELECTED_CHAT}
              />
            ))}
          </VStack>
        </SideNavItem>
      ))}
    </SideNavSection>
  );

  return (
    <SideNav
      xstyle={mode === 'default' && styles.desktopNav}
      collapsible={{ hasButton: false }}
      resizable={{ defaultWidth: 300, minWidth: 220, maxWidth: 420 }}
      header={(
        <SideNavHeading
          heading="Foundry"
          icon={<NavIcon icon={<Icon icon={SparklesIcon} size="sm" />} />}
          headingHref="#"
        />
      )}
      topContent={isDrawer ? undefined : menu}
      footer={isDrawer ? undefined : <AccountSection />}
      footerIcons={isDrawer ? undefined : <SideNavCollapseButton xstyle={styles.collapseButton} />}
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
}

export default function ShellSideNav() {
  return (
    <AppShell variant="wash" contentPadding={0} sideNav={<ShellNavigation />}>
      <Layout
        height="fill"
        contentWidth={768}
        content={(
          <LayoutContent padding={6}>
            <ConnectivityButton />
          </LayoutContent>
        )}
      />
    </AppShell>
  );
}

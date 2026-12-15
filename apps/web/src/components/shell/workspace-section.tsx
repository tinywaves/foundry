// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { VStack } from '@astryxdesign/core/Stack';
import * as stylex from '@stylexjs/stylex';
import { useTranslation } from 'react-i18next';
import { ConversationItem } from './conversation-item';
import { SELECTED_CHAT, WORKSPACES } from './mock-data';

const styles = stylex.create({
  desktopWorkspaces: {
    paddingBlock: 0,
  },
});

export function WorkspaceSection({ isDrawer }: { isDrawer: boolean }) {
  const { t } = useTranslation();
  return (
    <SideNavSection
      title={t('shell.navigation.workspaces')}
      isHeaderHidden
      xstyle={!isDrawer && styles.desktopWorkspaces}
    >
      {WORKSPACES.map((workspace) => (
        <SideNavItem
          key={workspace.name}
          label={t(workspace.name)}
          icon={workspace.icon}
          collapsible={{ defaultIsCollapsed: false }}
        >
          <VStack gap={0.5}>
            {workspace.chats.map((chat) => (
              <ConversationItem
                key={chat.label}
                label={t(chat.label)}
                status={chat.status}
                statusLabel={t(chat.statusLabel)}
                isSelected={chat.label === SELECTED_CHAT}
              />
            ))}
          </VStack>
        </SideNavItem>
      ))}
    </SideNavSection>
  );
}

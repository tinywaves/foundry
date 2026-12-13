// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { VStack } from '@astryxdesign/core/Stack';
import * as stylex from '@stylexjs/stylex';
import { ConversationItem } from './conversation-item';
import { SELECTED_CHAT, WORKSPACES } from './mock-data';

const styles = stylex.create({
  desktopWorkspaces: {
    paddingBlock: 0,
  },
});

export function WorkspaceSection({ isDrawer }: { isDrawer: boolean }) {
  return (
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
}

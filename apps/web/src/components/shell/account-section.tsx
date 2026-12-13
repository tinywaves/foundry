// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { Divider } from '@astryxdesign/core/Divider';
import { SideNavItem, SideNavSection, useSideNavCollapse } from '@astryxdesign/core/SideNav';
import { VStack } from '@astryxdesign/core/Stack';
import * as stylex from '@stylexjs/stylex';
import { SettingsIcon, CircleUserIcon as UserCircleIcon } from 'lucide-react';
import { useNavigate } from 'react-router';
import { panelPath } from '../../features/settings/panels';

const styles = stylex.create({
  expandedFooter: {
    marginBlockStart: 'calc(-1 * var(--spacing-1))',
  },
});

export function AccountSection() {
  const navigate = useNavigate();
  const { isCollapsible, isCollapsed } = useSideNavCollapse();
  return (
    <VStack gap={0} width="100%" xstyle={isCollapsible && !isCollapsed && styles.expandedFooter}>
      <Divider />
      <SideNavSection className="shell-account" title="Account" isHeaderHidden>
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

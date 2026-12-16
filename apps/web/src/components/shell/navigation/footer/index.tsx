// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { SideNavItem, SideNavSection, useSideNavCollapse } from '@astryxdesign/core/SideNav';
import { VStack } from '@astryxdesign/core/Stack';
import * as stylex from '@stylexjs/stylex';
import { SettingsIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { panelPath } from '../../../../features/settings/panels';
import { LocalServerItem } from './local-server';
import './index.css';

export { LocalServerDialog } from './local-server';

const styles = stylex.create({
  expandedFooter: {
    marginBlockStart: 'calc(-1 * var(--spacing-1))',
  },
});

export function NavigationFooter(serverProps: ComponentProps<typeof LocalServerItem>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isCollapsible, isCollapsed } = useSideNavCollapse();
  return (
    <VStack gap={0} width="100%" xstyle={isCollapsible && !isCollapsed && styles.expandedFooter}>
      <Divider />
      <SideNavSection
        className="shell-footer"
        title={t('shell.navigation.application')}
        isHeaderHidden
      >
        <Grid columns={2} gap={1} align="center">
          <SideNavItem
            label={t('settings.title')}
            icon={SettingsIcon}
            onClick={() => void navigate(panelPath('appearance'), { state: { background: location } })}
          />
          <LocalServerItem {...serverProps} />
        </Grid>
      </SideNavSection>
    </VStack>
  );
}

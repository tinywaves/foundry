// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { SideNavItem, SideNavSection, useSideNavRenderMode } from '@astryxdesign/core/SideNav';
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
  desktopFooter: {
    marginBlockStart: 'calc(-1 * var(--spacing-1))',
  },
  desktopActions: {
    gridTemplateColumns: 'repeat(2, minmax(max-content, 1fr))',
  },
});

export function NavigationFooter(serverProps: ComponentProps<typeof LocalServerItem>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useSideNavRenderMode() === 'default';
  return (
    <VStack gap={0} width="100%" xstyle={isDesktop && styles.desktopFooter}>
      <Divider />
      <SideNavSection
        className="shell-footer"
        title={t('shell.navigation.application')}
        isHeaderHidden
      >
        <Grid columns={2} gap={1} align="center" xstyle={isDesktop && styles.desktopActions}>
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

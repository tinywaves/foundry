// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { VStack } from '@astryxdesign/core/Stack';
import * as stylex from '@stylexjs/stylex';
import { SettingsIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { panelPath } from '../../../../features/settings/panels';
import { LocalServerItem } from './local-server';
import './index.css';

const styles = stylex.create({
  footer: {
    marginBlockStart: 'calc(-1 * var(--spacing-1))',
  },
  actions: {
    gridTemplateColumns: 'repeat(2, minmax(max-content, 1fr))',
  },
});

export function NavigationFooter(serverProps: ComponentProps<typeof LocalServerItem>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <VStack gap={0} width="100%" xstyle={styles.footer}>
      <Divider />
      <SideNavSection
        className="shell-footer"
        title={t('shell.navigation.application')}
        isHeaderHidden
      >
        <Grid columns={2} gap={1} align="center" xstyle={styles.actions}>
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

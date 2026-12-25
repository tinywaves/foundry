// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Heading } from '@astryxdesign/core/Text';
import { useTranslation } from 'react-i18next';
import { libraryPanel } from '../panels/index-temp';
import { styles } from './index.stylex';

export function SettingsSideNav({ titleId }: { titleId: string }) {
  const { t } = useTranslation();
  return (
    <SideNav
      aria-label={t('settings.sections')}
      xstyle={styles.sideNav}
      header={(
        <HStack gap={2} align="center" paddingInline={2} minHeight={32}>
          <Heading level={4} accessibilityLevel={1} id={titleId}>
            {t('settings.title')}
          </Heading>
        </HStack>
      )}
    >
      <SideNavSection title={t('settings.features')} xstyle={styles.sideNavSection}>
        <SideNavItem
          label={t(libraryPanel.label)}
          icon={<Icon icon={libraryPanel.icon} size="sm" color="primary" />}
          isSelected
        />
      </SideNavSection>
    </SideNav>
  );
}

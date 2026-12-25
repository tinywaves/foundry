// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Heading } from '@astryxdesign/core/Text';
import { useTranslation } from 'react-i18next';
import { PANEL_GROUPS } from '../panels/index-temp';
import type { PanelId } from '../panels/index-temp';
import { styles } from './index.stylex';

export function SettingsSideNav({
  titleId,
  activePanel,
  onSelectPanel,
}: {
  titleId: string;
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
}) {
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
      {PANEL_GROUPS.map((group) => (
        <SideNavSection
          key={group.id}
          title={t(group.label)}
          xstyle={styles.sideNavSection}
        >
          {group.panels.map((panel) => (
            <SideNavItem
              key={panel.id}
              label={t(panel.label)}
              icon={<Icon icon={panel.icon} size="sm" color="primary" />}
              isSelected={panel.id === activePanel}
              onClick={() => onSelectPanel(panel.id)}
            />
          ))}
        </SideNavSection>
      ))}
    </SideNav>
  );
}

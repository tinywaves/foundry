// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { Heading } from '@astryxdesign/core/Text';
import { PANEL_GROUPS } from '../panels';
import type { PanelId } from '../panels';
import { SettingsSearchInput, SettingsSearchResults } from '../search';
import type { SettingsSearch } from '../search/use-settings-search';
import { styles } from './index.stylex';

export function SettingsSideNav({
  titleId,
  search,
  activePanel,
  onSelectPanel,
}: {
  titleId: string;
  search: SettingsSearch;
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
}) {
  return (
    <SideNav
      aria-label="Settings sections"
      xstyle={styles.sideNav}
      header={(
        <HStack gap={2} align="center" paddingInline={2} minHeight={32}>
          <Heading level={4} accessibilityLevel={1} id={titleId}>
            Settings
          </Heading>
        </HStack>
      )}
      topContent={<SettingsSearchInput search={search} />}
    >
      {search.isActive
        ? (
            <SettingsSearchResults
              results={search.results}
              activeIndex={search.activeIndex}
              onActiveIndexChange={search.setActiveIndex}
              onSelect={(setting) => onSelectPanel(setting.panel)}
            />
          )
        : (
            PANEL_GROUPS.map((group) => (
              <SideNavSection
                key={group.label}
                title={group.label}
                xstyle={styles.sideNavSection}
              >
                {group.panels.map((panel) => (
                  <SideNavItem
                    key={panel.id}
                    label={panel.label}
                    icon={<Icon icon={panel.icon} size="sm" color="primary" />}
                    isSelected={panel.id === activePanel}
                    onClick={() => onSelectPanel(panel.id)}
                  />
                ))}
              </SideNavSection>
            ))
          )}
    </SideNav>
  );
}

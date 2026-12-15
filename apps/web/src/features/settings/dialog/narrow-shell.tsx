// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useTranslation } from 'react-i18next';
import { PANELS } from '../panels';
import type { PanelId } from '../panels';
import { SettingsSearchInput, SettingsSearchResults } from '../search';
import type { SettingsSearch } from '../search/use-settings-search';
import { row } from '../shared/row.stylex';
import { SettingsPanelBody, SettingsPanelHeading } from './content-pane';

function SettingsPanelTabs({
  activePanel,
  onSelectPanel,
}: {
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
}) {
  const { t } = useTranslation();
  return (
    <HStack
      as="nav"
      aria-label={t('settings.sections')}
      gap={1}
      wrap="wrap"
      isScrollable
      paddingInline={3}
      paddingBlock={2}
    >
      {PANELS.map((panel) => (
        <Button
          key={panel.id}
          label={t(panel.label)}
          icon={<Icon icon={panel.icon} size="sm" />}
          variant={panel.id === activePanel ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => onSelectPanel(panel.id)}
        />
      ))}
    </HStack>
  );
}

export function SettingsNarrowShell({
  titleId,
  search,
  activePanel,
  onSelectPanel,
  onClose,
}: {
  titleId: string;
  search: SettingsSearch;
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <VStack gap={0} height="100%">
      <HStack gap={2} align="center" paddingInline={3} paddingBlock={3}>
        <StackItem size="fill">
          <Text type="label" as="h1" id={titleId}>
            {t('settings.title')}
          </Text>
        </StackItem>
        <IconButton
          label={t('common.close')}
          variant="ghost"
          size="sm"
          icon={<Icon icon="close" size="sm" />}
          onClick={onClose}
        />
      </HStack>
      <Divider />
      <VStack paddingInline={3} paddingBlock={2}>
        <SettingsSearchInput search={search} />
      </VStack>
      {search.isActive
        ? (
            <VStack paddingInline={3} isScrollable>
              <SettingsSearchResults
                results={search.results}
                activeIndex={search.activeIndex}
                onActiveIndexChange={search.setActiveIndex}
                onSelect={(setting) => onSelectPanel(setting.panel)}
              />
            </VStack>
          )
        : (
            <>
              <SettingsPanelTabs
                activePanel={activePanel}
                onSelectPanel={onSelectPanel}
              />
              <Divider />
              <StackItem size="fill">
                <VStack
                  gap={4}
                  padding={4}
                  isScrollable
                  height="100%"
                  xstyle={row.panel}
                >
                  <SettingsPanelHeading panel={activePanel} />
                  <SettingsPanelBody panel={activePanel} />
                </VStack>
              </StackItem>
            </>
          )}
    </VStack>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { Divider } from '@astryxdesign/core/Divider';
import { DropdownMenu, DropdownMenuGroup, DropdownMenuItem } from '@astryxdesign/core/DropdownMenu';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useTranslation } from 'react-i18next';
import { PANEL_GROUPS } from '../panels';
import type { PanelId } from '../panels';
import { SettingsSearchInput, SettingsSearchResults } from '../search';
import type { SettingsSearch } from '../search/use-settings-search';
import { row } from '../shared/row.stylex';
import { SettingsPanelBody, SettingsPanelHeading } from './content-pane';

function SettingsPanelMenu({
  activePanel,
  onSelectPanel,
}: {
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
}) {
  const { t } = useTranslation();
  return (
    <DropdownMenu
      button={{
        label: t('settings.sections'),
        icon: <Icon icon="menu" size="sm" />,
        isIconOnly: true,
        variant: 'ghost',
      }}
    >
      {PANEL_GROUPS.map((group) => (
        <DropdownMenuGroup key={group.id} title={t(group.label)}>
          {group.panels.map((panel) => (
            <DropdownMenuItem
              key={panel.id}
              label={t(panel.label)}
              icon={panel.icon}
              aria-current={panel.id === activePanel ? 'page' : undefined}
              endContent={panel.id === activePanel && <Icon icon="check" size="sm" />}
              onClick={() => onSelectPanel(panel.id)}
            />
          ))}
        </DropdownMenuGroup>
      ))}
    </DropdownMenu>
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
      <HStack gap={2} align="center" paddingInline={3} paddingBlock={2}>
        <SettingsPanelMenu activePanel={activePanel} onSelectPanel={onSelectPanel} />
        <StackItem size="fill">
          <SettingsSearchInput search={search} />
        </StackItem>
      </HStack>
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

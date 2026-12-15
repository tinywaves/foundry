// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { VStack } from '@astryxdesign/core/VStack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ListItem } from '@astryxdesign/core/List';
import { Icon } from '@astryxdesign/core/Icon';
import { rtlStyles } from '@astryxdesign/core/utils';
import { ChevronRightIcon, MagnifyingGlassIcon as SearchIcon } from '@heroicons/react/24/outline';
import { useTranslation } from 'react-i18next';
import { panelConfig } from '../panels';

import type { SettingsSearch, SearchableSetting } from './use-settings-search';

export function SettingsSearchResults({
  results,
  activeIndex,
  onActiveIndexChange,
  onSelect,
}: {
  results: SearchableSetting[];
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
  onSelect: (setting: SearchableSetting) => void;
}) {
  const { t } = useTranslation();
  if (results.length === 0) {
    return (
      <VStack id="settings-search-results" gap={0.5} padding={2}>
        <Text type="label">{t('settings.search.empty')}</Text>
        <Text type="supporting" color="secondary">
          {t('settings.search.hint')}
        </Text>
      </VStack>
    );
  }
  return (
    <VStack
      as="ul"
      gap={0}
      id="settings-search-results"
      role="listbox"
      aria-label={t('settings.search.results')}
      isScrollable
    >
      {results.map((setting, index) => (
        <ListItem
          key={`${setting.panel}-${setting.title}`}
          id={`settings-search-result-${index}`}
          role="option"
          aria-selected={index === activeIndex}
          label={t(setting.title)}
          description={`${t(panelConfig(setting.panel).label)} · ${t(setting.description)}`}
          startContent={
            <Icon icon={setting.icon} size="sm" color="secondary" />
          }
          endContent={(
            <Icon
              icon={ChevronRightIcon}
              size="sm"
              color="secondary"
              xstyle={rtlStyles.mirror}
            />
          )}
          isSelected={index === activeIndex}
          onMouseEnter={() => onActiveIndexChange(index)}
          onClick={() => onSelect(setting)}
        />
      ))}
    </VStack>
  );
}
export function SettingsSearchInput({ search }: { search: SettingsSearch }) {
  const { t } = useTranslation();
  return (
    <TextInput
      label={t('settings.search.label')}
      isLabelHidden
      placeholder={t('settings.search.label')}
      size="sm"
      width="100%"
      hasClear
      startIcon={SearchIcon}
      role="combobox"
      aria-autocomplete="list"
      aria-controls="settings-search-results"
      aria-expanded={search.isActive && search.results.length > 0}
      aria-activedescendant={search.activeResultId}
      value={search.query}
      onChange={search.setQuery}
      onKeyDown={search.onKeyDown}
    />
  );
}

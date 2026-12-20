// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { useMemo, useState } from 'react';
import type { ComponentProps } from 'react';
import {
  ViewColumnsIcon,
  BellIcon,
  ClockIcon,
  DocumentTextIcon,
  CodeBracketIcon,
  GlobeAltIcon,
  PaintBrushIcon,
  LanguageIcon,
} from '@heroicons/react/24/outline';
import { CpuIcon, NetworkIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { definitions, language } from '@foundry/contracts';
import { PANELS } from '../panels';
import type { PanelId } from '../panels';

const languages = definitions[language].choices;

const SEARCHABLE_SETTINGS = [
  ...PANELS.map(({ label, description, id, icon }) => ({ title: label, description, panel: id, icon })),
  {
    title: 'settings.shortcuts.toggleSidebar.label',
    description: 'settings.shortcuts.toggleSidebar.description',
    panel: 'shortcuts',
    icon: ViewColumnsIcon,
  },
  ...([
    ['settings.notifications.inApp.title', 'settings.notifications.inApp.description'],
    ['settings.notifications.position.label', 'settings.search.position'],
    ['settings.notifications.duration.label', 'settings.search.duration'],
    ['settings.notifications.desktop.title', 'settings.search.desktop'],
    ['settings.notifications.when.label', 'settings.search.when'],
    ['settings.notifications.sound.label', 'settings.search.sound'],
    ['settings.notifications.previews.label', 'settings.search.previews'],
    ['settings.search.testNotification', 'settings.search.testDescription'],
  ] as const).map(([title, description]) => ({ title, description, panel: 'notifications' as const, icon: BellIcon })),
  {
    title: 'settings.appearance.theme.label',
    description: 'settings.search.theme',
    panel: 'appearance',
    icon: PaintBrushIcon,
  },
  {
    title: 'settings.appearance.interfaceFont.label',
    description: 'settings.search.interfaceFont',
    panel: 'appearance',
    icon: DocumentTextIcon,
  },
  {
    title: 'settings.appearance.monospaceFont.label',
    description: 'settings.search.monospaceFont',
    panel: 'appearance',
    icon: CodeBracketIcon,
  },
  {
    title: 'settings.language.label',
    description: 'settings.language.description',
    panel: 'language',
    icon: LanguageIcon,
  },
  {
    title: 'settings.region.timeZone.label',
    description: 'settings.region.timeZone.description',
    panel: 'language',
    icon: GlobeAltIcon,
  },
  {
    title: 'settings.region.timeFormat.label',
    description: 'settings.region.timeFormat.description',
    panel: 'language',
    icon: ClockIcon,
  },
  {
    title: 'settings.advanced.proxy.label',
    description: 'settings.advanced.proxy.description',
    panel: 'advanced',
    icon: NetworkIcon,
  },
  {
    title: 'settings.library.model',
    description: 'settings.library.description',
    panel: 'library',
    icon: CpuIcon,
  },
] as const;
export type SearchableSetting = typeof SEARCHABLE_SETTINGS[number];
function isMatch(setting: SearchableSetting, query: string, t: TFunction) {
  const terms: string[] = [t(setting.title), t(setting.description)];
  if (setting.title === 'settings.language.label') {
    // Keep the language control searchable in every supported language.
    for (const lng of languages) {
      if (lng === 'system') {
        terms.push(t('common.system'));
      } else {
        terms.push(t('settings.language.label', { lng }), t('settings.language.nativeName', { lng }));
      }
    }
  }
  return terms.some((value) => value.toLowerCase().includes(query));
}
export function useSettingsSearch(onSelectPanel: (panel: PanelId) => void) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const normalized = query.trim().toLowerCase();
  const isActive = normalized.length > 0;
  const results = useMemo(
    () =>
      isActive
        ? SEARCHABLE_SETTINGS.filter((setting) =>
            isMatch(setting, normalized, t),
          )
        : [],
    [isActive, normalized, t],
  );
  // A language change in another window can narrow the current result set.
  const activeIndex = index < results.length ? index : 0;
  const onKeyDown: ComponentProps<'input'>['onKeyDown'] = (event) => {
    if (query && event.key === 'Escape') {
      event.preventDefault();
      setQuery('');
      return;
    }
    if (!isActive || results.length === 0) {
      return;
    }
    switch (event.key) {
      case 'ArrowDown': {
        event.preventDefault();
        setIndex((activeIndex + 1) % results.length);
        break;
      }
      case 'ArrowUp': {
        event.preventDefault();
        setIndex((activeIndex - 1 + results.length) % results.length);
        break;
      }
      case 'Enter': {
        event.preventDefault();
        onSelectPanel(results[activeIndex].panel);
        break;
      }
    }
  };
  return {
    query,
    setQuery: (value: string) => {
      setQuery(value);
      setIndex(0);
    },
    isActive,
    results,
    activeIndex,
    setActiveIndex: setIndex,
    onKeyDown,
    activeResultId:
      isActive && results.length > 0
        ? `settings-search-result-${activeIndex}`
        : undefined,
  };
}
export type SettingsSearch = ReturnType<typeof useSettingsSearch>;

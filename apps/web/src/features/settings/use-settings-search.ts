// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { useMemo, useState } from 'react';
import type { ComponentProps } from 'react';
import { DocumentTextIcon, CodeBracketIcon, PaintBrushIcon } from '@heroicons/react/24/outline';
import { PANELS } from './panels';
import type { PanelId } from './panels';

const SEARCHABLE_SETTINGS = [
  ...PANELS.map(({ label, description, id, icon }) => ({ title: label, description, panel: id, icon })),
  {
    title: 'Color theme',
    description: 'Light, dark or system',
    panel: 'appearance',
    icon: PaintBrushIcon,
  },
  {
    title: 'Interface font',
    description: 'Interface typography',
    panel: 'appearance',
    icon: DocumentTextIcon,
  },
  {
    title: 'Monospace font',
    description: 'Monospace typography for code',
    panel: 'appearance',
    icon: CodeBracketIcon,
  },
] as const;
export type SearchableSetting = typeof SEARCHABLE_SETTINGS[number];
function isMatch(setting: SearchableSetting, query: string) {
  return [setting.title, setting.description].some((value) => value.toLowerCase().includes(query));
}
export function useSettingsSearch(onSelectPanel: (panel: PanelId) => void) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const normalized = query.trim().toLowerCase();
  const isActive = normalized.length > 0;
  const results = useMemo(
    () =>
      isActive
        ? SEARCHABLE_SETTINGS.filter((setting) =>
            isMatch(setting, normalized),
          )
        : [],
    [isActive, normalized],
  );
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
        setActiveIndex((index) => (index + 1) % results.length);
        break;
      }
      case 'ArrowUp': {
        event.preventDefault();
        setActiveIndex((index) => (index - 1 + results.length) % results.length);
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
      setActiveIndex(0);
    },
    isActive,
    results,
    activeIndex,
    setActiveIndex,
    onKeyDown,
    activeResultId:
      isActive && results.length > 0
        ? `settings-search-result-${activeIndex}`
        : undefined,
  };
}
export type SettingsSearch = ReturnType<typeof useSettingsSearch>;

// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import {
  AdjustmentsHorizontalIcon,
  BookOpenIcon,
  PaintBrushIcon,
  BellIcon as NotificationIcon,
  CommandLineIcon as KeyboardIcon,
  GlobeAltIcon as GlobeIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';
import type { MessageKey } from '../../../app/i18n';
import { AdvancedPanel } from './advanced';
import { AppearancePanel } from './appearance';
import { ShortcutsPanel } from './keyboard-shortcuts';
import { LanguagePanel } from './language-region';
import { LibraryPanel } from './library';
import { NotificationsPanel } from './notifications';

export type PanelId = 'appearance' | 'notifications' | 'shortcuts' | 'language' | 'advanced' | 'library';
type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;
export interface PanelConfig {
  id: PanelId;
  label: MessageKey;
  description: MessageKey;
  icon: IconComponent;
  component: ComponentType;
}
export const PANEL_GROUPS: Array<{ id: string; label: MessageKey; panels: PanelConfig[] }> = [
  {
    id: 'workspace',
    label: 'settings.workspace',
    panels: [
      {
        id: 'appearance',
        label: 'settings.appearance.title',
        description: 'settings.appearance.summary',
        icon: PaintBrushIcon,
        component: AppearancePanel,
      },
      {
        id: 'notifications',
        label: 'settings.notifications.title',
        description: 'settings.notifications.summary',
        icon: NotificationIcon,
        component: NotificationsPanel,
      },
      {
        id: 'shortcuts',
        label: 'settings.shortcuts.title',
        description: 'settings.shortcuts.summary',
        icon: KeyboardIcon,
        component: ShortcutsPanel,
      },
      {
        id: 'language',
        label: 'settings.language.title',
        description: 'settings.language.summary',
        icon: GlobeIcon,
        component: LanguagePanel,
      },
      {
        id: 'advanced',
        label: 'settings.advanced.title',
        description: 'settings.advanced.summary',
        icon: AdjustmentsHorizontalIcon,
        component: AdvancedPanel,
      },
    ],
  },
  {
    id: 'features',
    label: 'settings.features',
    panels: [
      {
        id: 'library',
        label: 'shell.navigation.library',
        description: 'settings.library.summary',
        icon: BookOpenIcon,
        component: LibraryPanel,
      },
    ],
  },
];
export const PANELS: PanelConfig[] = PANEL_GROUPS.flatMap((group) => group.panels);
export function panelConfig(id: PanelId): PanelConfig {
  return PANELS.find((panel) => panel.id === id) ?? PANELS[0];
}
export function panelPath(panel: PanelId) {
  const group = PANEL_GROUPS.find((item) => item.panels.some((entry) => entry.id === panel));
  return `/settings/${group?.id}/${panel}`;
}

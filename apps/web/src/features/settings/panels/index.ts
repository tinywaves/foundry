// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import {
  PaintBrushIcon,
  BellIcon as NotificationIcon,
  CommandLineIcon as KeyboardIcon,
  GlobeAltIcon as GlobeIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';
import { AppearancePanel } from './appearance';
import { ShortcutsPanel } from './keyboard-shortcuts';
import { NotificationsPanel } from './notifications';

export type PanelId = 'appearance' | 'notifications' | 'shortcuts' | 'language';
type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;
interface PanelConfig {
  id: PanelId;
  label: string;
  description: string;
  icon: IconComponent;
  component: ComponentType | null;
}
export const PANEL_GROUPS: Array<{ id: string; label: string; panels: PanelConfig[] }> = [
  {
    id: 'workspace',
    label: 'Workspace',
    panels: [
      {
        id: 'appearance',
        label: 'Appearance',
        description: 'Color theme, interface font, and monospace font.',
        icon: PaintBrushIcon,
        component: AppearancePanel,
      },
      {
        id: 'notifications',
        label: 'Notifications',
        description: 'Choose how notifications appear in Foundry and on your desktop.',
        icon: NotificationIcon,
        component: NotificationsPanel,
      },
      {
        id: 'shortcuts',
        label: 'Keyboard shortcuts',
        description: 'Customize keyboard shortcuts for Foundry.',
        icon: KeyboardIcon,
        component: ShortcutsPanel,
      },
      {
        id: 'language',
        label: 'Language & region',
        description: 'Language, formats, and time zone.',
        icon: GlobeIcon,
        component: null,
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

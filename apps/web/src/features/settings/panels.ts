// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import {
  PaintBrushIcon,
  BellIcon as NotificationIcon,
  CommandLineIcon as KeyboardIcon,
  GlobeAltIcon as GlobeIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';

export type PanelId = 'appearance' | 'notifications' | 'shortcuts' | 'language';
type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;
interface PanelConfig {
  id: PanelId;
  label: string;
  description: string;
  icon: IconComponent;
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
      },
      {
        id: 'notifications',
        label: 'Notifications',
        description: 'Choose how notifications appear in Foundry and on your desktop.',
        icon: NotificationIcon,
      },
      {
        id: 'shortcuts',
        label: 'Keyboard shortcuts',
        description: 'Rebind or switch off any shortcut on this surface.',
        icon: KeyboardIcon,
      },
      {
        id: 'language',
        label: 'Language & region',
        description: 'Language, formats, and time zone.',
        icon: GlobeIcon,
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

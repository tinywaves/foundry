// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import {
  UserCircleIcon,
  LockClosedIcon as LockIcon,
  CreditCardIcon,
  PaintBrushIcon,
  BellIcon as NotificationIcon,
  CommandLineIcon as KeyboardIcon,
  GlobeAltIcon as GlobeIcon,
  ShieldCheckIcon as ShieldIcon,
  PuzzlePieceIcon as IntegrationIcon,
  CodeBracketIcon as CodeIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';

export type PanelId =
  | 'profile'
  | 'security'
  | 'billing'
  | 'appearance'
  | 'notifications'
  | 'shortcuts'
  | 'language'
  | 'privacy'
  | 'integrations'
  | 'developer';
type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;
interface PanelConfig {
  id: PanelId;
  label: string;
  description: string;
  icon: IconComponent;
}
export const PANEL_GROUPS: Array<{ id: string; label: string; panels: PanelConfig[] }> = [
  {
    id: 'account',
    label: 'Account',
    panels: [
      {
        id: 'profile',
        label: 'Profile',
        description: 'How you appear to everyone else in the workspace.',
        icon: UserCircleIcon,
      },
      {
        id: 'security',
        label: 'Login & security',
        description: 'Sign-in methods and the devices signed in right now.',
        icon: LockIcon,
      },
      {
        id: 'billing',
        label: 'Billing',
        description: 'Your plan, seats, and where invoices are sent.',
        icon: CreditCardIcon,
      },
    ],
  },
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
        description: 'What reaches you, and where it arrives.',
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
  {
    id: 'advanced',
    label: 'Advanced',
    panels: [
      {
        id: 'privacy',
        label: 'Privacy',
        description: 'What you share, and what we keep.',
        icon: ShieldIcon,
      },
      {
        id: 'integrations',
        label: 'Connected apps',
        description: 'Services with access to this workspace.',
        icon: IntegrationIcon,
      },
      {
        id: 'developer',
        label: 'Developer',
        description: 'API access and pre-release features.',
        icon: CodeIcon,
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

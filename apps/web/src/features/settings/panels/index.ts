import BookOpen01Icon from '@hugeicons/core-free-icons/BookOpen01Icon';
import Globe02Icon from '@hugeicons/core-free-icons/Globe02Icon';
import KeyboardIcon from '@hugeicons/core-free-icons/KeyboardIcon';
import Notification01Icon from '@hugeicons/core-free-icons/Notification01Icon';
import PaintBoardIcon from '@hugeicons/core-free-icons/PaintBoardIcon';
import Settings01Icon from '@hugeicons/core-free-icons/Settings01Icon';
import type { IconSvgElement } from '@hugeicons/react';
import type { ComponentType } from 'react';
import type { MessageKey } from '#app/i18n';
import { LibraryPanel } from './features/library';
import { AdvancedPanel } from './workspace/advanced';
import { AppearancePanel } from './workspace/appearance';
import { ShortcutsPanel } from './workspace/keyboard-shortcuts';
import { LanguagePanel } from './workspace/language-region';
import { NotificationsPanel } from './workspace/notifications';

export type PanelId = 'appearance' | 'notifications' | 'shortcuts' | 'language' | 'advanced' | 'library';

interface PanelConfig {
  id: PanelId;
  label: MessageKey;
  description: MessageKey;
  icon: IconSvgElement;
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
        icon: PaintBoardIcon,
        component: AppearancePanel,
      },
      {
        id: 'notifications',
        label: 'settings.notifications.title',
        description: 'settings.notifications.summary',
        icon: Notification01Icon,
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
        icon: Globe02Icon,
        component: LanguagePanel,
      },
      {
        id: 'advanced',
        label: 'settings.advanced.title',
        description: 'settings.advanced.summary',
        icon: Settings01Icon,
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
        icon: BookOpen01Icon,
        component: LibraryPanel,
      },
    ],
  },
];

export function panelPath(panel: PanelId) {
  const group = PANEL_GROUPS.find((item) => item.panels.map((entry) => entry.id).includes(panel));
  return `/settings/${group?.id}/${panel}`;
}

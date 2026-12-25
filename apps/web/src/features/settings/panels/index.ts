import PaintBoardIcon from '@hugeicons/core-free-icons/PaintBoardIcon';
import type { IconSvgElement } from '@hugeicons/react';
import type { ComponentType } from 'react';
import type { MessageKey } from '../../../app/i18n';
import { AppearancePanel } from './workspace/appearance';

export type PanelId = 'appearance';

export interface PanelConfig {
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
    ],
  },
];

export function panelPath(panel: PanelId) {
  const group = PANEL_GROUPS.find((item) => item.panels.map((entry) => entry.id).includes(panel));
  return `/settings/${group?.id}/${panel}`;
}

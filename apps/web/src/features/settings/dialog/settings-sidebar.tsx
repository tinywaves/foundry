import Globe02Icon from '@hugeicons/core-free-icons/Globe02Icon';
import Home01Icon from '@hugeicons/core-free-icons/Home01Icon';
import KeyboardIcon from '@hugeicons/core-free-icons/KeyboardIcon';
import LinkIcon from '@hugeicons/core-free-icons/LinkIcon';
import Menu09Icon from '@hugeicons/core-free-icons/Menu09Icon';
import Message01Icon from '@hugeicons/core-free-icons/Message01Icon';
import Notification01Icon from '@hugeicons/core-free-icons/Notification01Icon';
import RecordIcon from '@hugeicons/core-free-icons/RecordIcon';
import Settings01Icon from '@hugeicons/core-free-icons/Settings01Icon';
import Shield01Icon from '@hugeicons/core-free-icons/Shield01Icon';
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { SidebarContent, SidebarGroup, SidebarMenu, SidebarMenuButton } from '#components/ui/sidebar';
import { PANEL_GROUPS } from '../panels';
import type { PanelConfig, PanelId } from '../panels';

const exampleItems = [
  { name: 'Notifications', icon: Notification01Icon },
  { name: 'Navigation', icon: Menu09Icon },
  { name: 'Home', icon: Home01Icon },
  { name: 'Messages & media', icon: Message01Icon },
  { name: 'Language & region', icon: Globe02Icon },
  { name: 'Accessibility', icon: KeyboardIcon },
  { name: 'Mark as read', icon: Tick02Icon },
  { name: 'Audio & video', icon: RecordIcon },
  { name: 'Connected accounts', icon: LinkIcon },
  { name: 'Privacy & visibility', icon: Shield01Icon },
  { name: 'Advanced', icon: Settings01Icon },
];

export function SettingsSidebar({ activeItem, onSelectPanel, onSelectExample }: {
  activeItem: string | undefined;
  onSelectPanel: (id: PanelId) => void;
  onSelectExample: (name: string) => void;
}) {
  const { t } = useTranslation();

  function renderItem(item: PanelConfig | typeof exampleItems[number]) {
    const isPanel = 'id' in item;
    const key = isPanel ? item.id : item.name;
    const current = isPanel ? 'page' : 'true';
    return (
      <li key={key}>
        <SidebarMenuButton
          type="button"
          isActive={key === activeItem}
          aria-current={key === activeItem ? current : undefined}
          onClick={() => {
            if (isPanel) {
              onSelectPanel(item.id);
            } else {
              onSelectExample(item.name);
            }
          }}
        >
          <HugeiconsIcon icon={item.icon} strokeWidth={2} aria-hidden="true" />
          <span>{isPanel ? t(item.label) : item.name}</span>
        </SidebarMenuButton>
      </li>
    );
  }

  return (
    <nav
      aria-label={t('settings.sections')}
      className="flex w-52 shrink-0 flex-col bg-sidebar text-sidebar-foreground"
    >
      <SidebarContent>
        {PANEL_GROUPS.map((group) => (
          <SidebarGroup key={group.id} className="py-2">
            <h2
              className="
                flex h-8 items-center px-2 text-xs font-medium
                text-sidebar-foreground/70
              "
            >
              {t(group.label)}
            </h2>
            <SidebarMenu>
              {group.panels.map((panel) => renderItem(panel))}
              {group.id === 'workspace' && exampleItems.map((item) => renderItem(item))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </nav>
  );
}

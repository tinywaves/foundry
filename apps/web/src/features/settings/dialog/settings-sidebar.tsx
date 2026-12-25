import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { SidebarContent, SidebarGroup, SidebarMenu, SidebarMenuButton } from '#components/ui/sidebar';
import { PANEL_GROUPS } from '../panels';
import type { PanelId } from '../panels';

export function SettingsSidebar({ activeItem, onSelectPanel }: {
  activeItem: PanelId;
  onSelectPanel: (id: PanelId) => void;
}) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('settings.sections')}
      className="flex w-52 shrink-0 flex-col bg-sidebar text-sidebar-foreground"
    >
      <SidebarContent className="py-2">
        {PANEL_GROUPS.map((group) => (
          <SidebarGroup key={group.id} className="py-0">
            <h2
              className="
                flex h-8 items-center px-2 text-xs font-medium
                text-sidebar-foreground/70
              "
            >
              {t(group.label)}
            </h2>
            <SidebarMenu>
              {group.panels.map((panel) => (
                <li key={panel.id}>
                  <SidebarMenuButton
                    type="button"
                    isActive={panel.id === activeItem}
                    aria-current={panel.id === activeItem ? 'page' : undefined}
                    onClick={() => onSelectPanel(panel.id)}
                  >
                    <HugeiconsIcon icon={panel.icon} strokeWidth={2} aria-hidden="true" />
                    <span>{t(panel.label)}</span>
                  </SidebarMenuButton>
                </li>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </nav>
  );
}

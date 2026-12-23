import Settings01Icon from '@hugeicons/core-free-icons/Settings01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { SidebarFooter, SidebarMenuButton } from '#components/ui/sidebar';
import { panelPath } from '../../../../features/settings/panels';
import { LocalServerItem } from './local-server';

export function NavigationFooter(serverProps: ComponentProps<typeof LocalServerItem>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <SidebarFooter
      role="group"
      aria-label={t('shell.navigation.application')}
      className="
        grid grid-cols-[auto_auto] gap-1 border-t border-sidebar-border
      "
    >
      <SidebarMenuButton
        className="justify-center gap-1.5 px-1 text-xs"
        onClick={() => void navigate(panelPath('appearance'), { state: { background: location } })}
      >
        <HugeiconsIcon icon={Settings01Icon} aria-hidden="true" />
        <span>{t('settings.title')}</span>
      </SidebarMenuButton>
      <LocalServerItem {...serverProps} />
    </SidebarFooter>
  );
}

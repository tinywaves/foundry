import { Popover } from '@astryxdesign/core/Popover';
import { SideNavItem } from '@astryxdesign/core/SideNav';
import { useQuery } from '@tanstack/react-query';
import { MonitorIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { connectionQuery } from '../../../../../app/server';
import { ServerPanel } from './server-panel';
import { ServerStatus } from './server-status';

export function LocalServerItem({ isOpen, onOpenChange }: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const { t } = useTranslation();
  const { status } = useQuery(connectionQuery);
  const label = t('shell.connection.title');
  return (
    <Popover
      label={label}
      placement="above"
      alignment="end"
      width={276}
      padding={1.5}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      content={isOpen && <ServerPanel />}
    >
      <SideNavItem label={label} icon={MonitorIcon} endContent={<ServerStatus status={status} />} />
    </Popover>
  );
}

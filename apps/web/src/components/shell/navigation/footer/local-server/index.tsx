import { Dialog } from '@astryxdesign/core/Dialog';
import { Popover } from '@astryxdesign/core/Popover';
import { SideNavItem } from '@astryxdesign/core/SideNav';
import { useQuery } from '@tanstack/react-query';
import { MonitorIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { connectionQuery } from '../../../../../app/server';
import { ServerPanel } from './server-panel';
import { ServerStatus } from './server-status';

export function LocalServerItem({ onOpenDialog, isOpen, onOpenChange }: {
  onOpenDialog?: () => void;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const { t } = useTranslation();
  const { status } = useQuery(connectionQuery);
  const label = t('shell.connection.title');
  const item = (
    <SideNavItem
      label={label}
      icon={MonitorIcon}
      endContent={<ServerStatus status={status} />}
      onClick={onOpenDialog}
    />
  );
  // Drawer rows close the drawer on activation, so their dialog lives in Shell.
  if (onOpenDialog) {
    return item;
  }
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
      {item}
    </Popover>
  );
}

export function LocalServerDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      isOpen
      aria-label={t('shell.connection.title')}
      width={352}
      padding={2}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <ServerPanel onClose={onClose} />
    </Dialog>
  );
}

import ServerStack01Icon from '@hugeicons/core-free-icons/ServerStack01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Popover, PopoverContent, PopoverTrigger } from '#components/ui/popover';
import { SidebarMenuButton } from '#components/ui/sidebar';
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
    <Popover open={isOpen} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={(
          <SidebarMenuButton
            className="
              justify-center gap-1.5 px-1 text-xs
              data-popup-open:bg-sidebar-accent
            "
          />
        )}
      >
        <HugeiconsIcon icon={ServerStack01Icon} aria-hidden="true" />
        <span>{label}</span>
        <ServerStatus status={status} />
      </PopoverTrigger>
      <PopoverContent
        aria-label={label}
        side="top"
        align="end"
        sideOffset={8}
        className="gap-2 p-2"
      >
        {isOpen && <ServerPanel />}
      </PopoverContent>
    </Popover>
  );
}

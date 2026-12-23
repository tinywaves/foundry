import type { QueryStatus } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { cn } from '#lib/utils';

const statuses = {
  pending: { label: 'shell.connection.checking', color: 'bg-muted-foreground' },
  success: { label: 'shell.connection.connected', color: 'bg-green-600' },
  error: { label: 'shell.connection.disconnected', color: 'bg-destructive' },
} as const;

export function ServerStatus({ status }: { status: QueryStatus }) {
  const { t } = useTranslation();
  const label = t(statuses[status].label);
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span role="status" />}
        className="flex shrink-0 items-center"
      >
        <span
          role="img"
          aria-label={label}
          className={cn('block size-1.5 rounded-full ring-2 ring-sidebar', statuses[status].color)}
        />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

import { HugeiconsIcon } from '@hugeicons/react';
import type { IconSvgElement } from '@hugeicons/react';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '#components/ui/empty';
import { cn } from '#lib/utils';

export interface ListStateProps {
  title: string;
  compact?: boolean;
}

export function ListState({ icon, title, compact, loading }: ListStateProps & {
  icon: IconSvgElement;
  loading?: boolean;
}) {
  const isHeading = !compact && !loading;
  return (
    <Empty className={compact ? 'p-3' : 'shadcn min-h-full'} role={loading && !compact ? 'status' : undefined}>
      <EmptyHeader className={compact ? 'gap-1.5' : 'gap-2'}>
        <EmptyMedia className="mb-0">
          <HugeiconsIcon
            icon={icon}
            className={cn(compact ? 'size-5' : 'size-8', loading && `
              animate-spin
              motion-reduce:animate-none
            `)}
            aria-hidden="true"
          />
        </EmptyMedia>
        <EmptyTitle
          role={isHeading ? 'heading' : undefined}
          aria-level={isHeading ? 2 : undefined}
          className={compact
            ? 'text-xs font-normal text-muted-foreground'
            : 'text-lg'}
        >
          {title}
        </EmptyTitle>
      </EmptyHeader>
    </Empty>
  );
}

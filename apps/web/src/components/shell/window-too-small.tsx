import HorizontalResizeIcon from '@hugeicons/core-free-icons/HorizontalResizeIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '#components/ui/empty';

export function WindowTooSmall() {
  const { t } = useTranslation();
  return (
    <main className="shadcn flex min-h-dvh">
      <Empty>
        <EmptyHeader className="max-w-full gap-2 wrap-anywhere">
          <EmptyMedia variant="icon" className="size-12 rounded-xl">
            <HugeiconsIcon icon={HorizontalResizeIcon} className="size-6" aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle role="heading" aria-level={1} className="text-lg">
            {t('shell.windowTooSmall')}
          </EmptyTitle>
        </EmptyHeader>
      </Empty>
    </main>
  );
}

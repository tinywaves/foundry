import Clock01Icon from '@hugeicons/core-free-icons/Clock01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { createTimeFormatter } from './time';
import type { TimeFormat } from './time';
import { useClock } from './use-clock';

export function TimePreview({ zone, format }: { zone: string | undefined; format: TimeFormat }) {
  const { t } = useTranslation();
  const now = useClock(1000);
  const formatTime = useMemo(() => createTimeFormatter(zone, format), [zone, format]);
  return (
    <div
      className="
        flex items-center justify-between gap-3 rounded-md border px-3 py-2.5
        text-xs
      "
    >
      <span className="flex items-center gap-2 text-muted-foreground">
        <HugeiconsIcon icon={Clock01Icon} className="size-3.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        {t('settings.region.currentTime', { zone: zone ?? t('common.system') })}
      </span>
      <time className="shrink-0 font-medium tabular-nums" dateTime={new Date(now).toISOString()}>
        {formatTime(now)}
      </time>
    </div>
  );
}

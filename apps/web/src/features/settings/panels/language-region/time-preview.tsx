import { useMemo } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useTranslation } from 'react-i18next';
import { createTimeFormatter } from './time';
import type { TimeFormat } from './time';
import { useClock } from './use-clock';

export function TimePreview({ zone, format }: { zone: string | undefined; format: TimeFormat }) {
  const { t } = useTranslation();
  const now = useClock(1000);
  const formatTime = useMemo(() => createTimeFormatter(zone, format), [zone, format]);
  return (
    <Card padding={3} width="100%">
      <VStack gap={1}>
        <Text type="label">{t('settings.region.currentTime', { zone: zone ?? t('common.system') })}</Text>
        <Text type="supporting" color="secondary">
          <time dateTime={new Date(now).toISOString()}>{formatTime(now)}</time>
        </Text>
      </VStack>
    </Card>
  );
}

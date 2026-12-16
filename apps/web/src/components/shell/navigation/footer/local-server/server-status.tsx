import { HStack } from '@astryxdesign/core/Stack';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import type { QueryStatus } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

const labels = {
  pending: 'shell.connection.checking',
  success: 'shell.connection.connected',
  error: 'shell.connection.disconnected',
} as const;

export function ServerStatus({ status }: { status: QueryStatus }) {
  const { t } = useTranslation();
  const label = t(labels[status]);
  return (
    <HStack as="span" align="center" role="status">
      <StatusDot variant={status === 'pending' ? 'neutral' : status} label={label} tooltip={label} />
    </HStack>
  );
}

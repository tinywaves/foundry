import { Button } from '@astryxdesign/core/Button';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { OpenTarget } from '@foundry/contracts';
import { useQuery } from '@tanstack/react-query';
import { ActivityIcon, LogsIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { client } from '../../../../../app/client';
import { connectionQuery, serverInfoQuery } from '../../../../../app/server';
import { useNotifications } from '../../../../../features/notifications/use-notifications';
import { ServerStatus } from './server-status';
import { ServerValue } from './server-value';
import { styles } from './index.stylex';

export function ServerPanel({ onClose }: { onClose?: () => void }) {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const connection = useQuery(connectionQuery);
  const info = useQuery({ ...serverInfoQuery, enabled: connection.isSuccess });

  async function open(target: OpenTarget) {
    try {
      await client.open(target);
    } catch {
      const message = target === 'server-log' ? 'shell.connection.logsError' : 'shell.connection.directoryError';
      notifications.inApp({ type: 'error', body: t(message) });
    }
  }

  async function check() {
    const result = await connection.refetch();
    if (result.isSuccess) {
      notifications.inApp({ body: t('shell.connection.success'), uniqueID: 'connectivity' });
      if (connection.isSuccess) {
        void info.refetch();
      }
    } else {
      notifications.inApp({ body: t('shell.connection.error'), type: 'error', uniqueID: 'connectivity' });
    }
  }

  return (
    <VStack gap={1.5}>
      {onClose && (
        <HStack gap={2} align="center" paddingInlineStart={2}>
          <StackItem size="fill">
            <Text type="label" as="h2">{t('shell.connection.title')}</Text>
          </StackItem>
          <ServerStatus status={connection.status} />
          <Button
            label={t('common.close')}
            icon={<Icon icon="close" size="sm" />}
            isIconOnly
            variant="ghost"
            onClick={onClose}
          />
        </HStack>
      )}
      <VStack paddingBlockStart={0.5} gap={0.5}>
        {!connection.isError && info.isPending && <Text role="status">{t('shell.connection.loading')}</Text>}
        {(connection.isError || info.isError) && (
          <Text role="alert">{t(connection.isError ? 'shell.connection.error' : 'shell.connection.unavailable')}</Text>
        )}
        {connection.isSuccess && info.isSuccess && (
          <>
            <ServerValue value={info.data.url} copyLabel={t('shell.connection.copyAddress')} />
            <ServerValue
              value={info.data.dataDirectory}
              copyLabel={t('shell.connection.copyDirectory')}
              onOpen={() => open('data-directory')}
            />
          </>
        )}
      </VStack>
      <Divider />
      <Grid columns={2} gap={1}>
        <Button
          size="sm"
          variant="ghost"
          label={t('shell.connection.test')}
          icon={<Icon icon={ActivityIcon} size="sm" color="secondary" />}
          clickAction={check}
          xstyle={styles.action}
        />
        <Button
          size="sm"
          variant="ghost"
          label={t('shell.connection.viewLogs')}
          icon={<Icon icon={LogsIcon} size="sm" color="secondary" />}
          isDisabled={!connection.isSuccess}
          clickAction={() => open('server-log')}
          xstyle={styles.action}
        />
      </Grid>
    </VStack>
  );
}

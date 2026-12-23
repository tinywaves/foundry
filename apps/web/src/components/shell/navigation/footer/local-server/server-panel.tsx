import Activity01Icon from '@hugeicons/core-free-icons/Activity01Icon';
import File02Icon from '@hugeicons/core-free-icons/File02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { Button } from '#components/ui/button';
import { Separator } from '#components/ui/separator';
import type { OpenTarget } from '@foundry/contracts';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { client } from '../../../../../app/client';
import { connectionQuery, serverInfoQuery } from '../../../../../app/server';
import { useNotifications } from '../../../../../features/notifications/use-notifications';
import { ServerValue } from './server-value';

export function ServerPanel() {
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
    <>
      <div className="flex flex-col gap-1">
        {!connection.isError && info.isPending && <p role="status">{t('shell.connection.loading')}</p>}
        {(connection.isError || info.isError) && (
          <p role="alert">{t(connection.isError ? 'shell.connection.error' : 'shell.connection.unavailable')}</p>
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
      </div>
      <Separator />
      <div className="grid grid-cols-2 gap-1">
        <Button variant="ghost" disabled={connection.isFetching} onClick={check}>
          <HugeiconsIcon icon={Activity01Icon} aria-hidden="true" />
          {t('shell.connection.test')}
        </Button>
        <Button variant="ghost" disabled={!connection.isSuccess} onClick={() => open('server-log')}>
          <HugeiconsIcon icon={File02Icon} aria-hidden="true" />
          {t('shell.connection.viewLogs')}
        </Button>
      </div>
    </>
  );
}

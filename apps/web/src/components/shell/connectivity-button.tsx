import { Button } from '@astryxdesign/core/Button';
import { useToast } from '@astryxdesign/core/Toast';
import { useTranslation } from 'react-i18next';
import { client } from '../../app/client';
import { useState } from 'react';

export function ConnectivityButton() {
  const { t } = useTranslation();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  async function check() {
    setPending(true);
    try {
      await client.ping();
      toast({ body: t('shell.connection.success'), uniqueID: 'connectivity' });
    } catch {
      toast({ body: t('shell.connection.error'), type: 'error', uniqueID: 'connectivity' });
    } finally {
      setPending(false);
    }
  }
  return (
    <Button
      label={t('shell.connection.test')}
      isLoading={pending}
      isDisabled={pending}
      onClick={check}
    />
  );
}

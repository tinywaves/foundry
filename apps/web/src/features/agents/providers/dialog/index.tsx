import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { client } from '../../../../app/client';
import { ProviderForm } from './provider-form';

export function ProviderDialog({ id, onClose }: { id?: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [isBusy, setIsBusy] = useState(false);
  const detail = useQuery({
    queryKey: ['providers', id],
    queryFn: () => client.providers.get(id!),
    enabled: Boolean(id),
    gcTime: 0,
    // Keep the form mounted while a previously hidden editor reloads its own details.
    placeholderData: (previous) => (previous?.id === id ? previous : undefined),
    networkMode: 'always',
    retry: false,
  });
  const title = t(id ? 'providers.edit' : 'providers.add');
  function change(isOpen: boolean) {
    if (!isOpen && !isBusy) {
      onClose();
    }
  }
  const header = <DialogHeader title={title} onOpenChange={change} />;
  return (
    <Dialog
      isOpen
      purpose="form"
      aria-label={title}
      width={560}
      maxHeight="calc(100dvh - 2 * var(--dialog-block-margin, 1rem))"
      onOpenChange={change}
    >
      {id && !detail.data
        ? (
            <Layout header={header}>
              <LayoutContent>
                {detail.isPending
                  ? <Text role="status">{t('providers.loading')}</Text>
                  : (
                      <VStack gap={3}>
                        <Text role="alert">{t('providers.loadError')}</Text>
                        <Button label={t('common.retry')} onClick={() => void detail.refetch()} />
                      </VStack>
                    )}
              </LayoutContent>
            </Layout>
          )
        : <ProviderForm header={header} provider={detail.data} onClose={onClose} setIsBusy={setIsBusy} isBusy={isBusy} />}
    </Dialog>
  );
}

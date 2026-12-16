import { Button } from '@astryxdesign/core/Button';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Grid } from '@astryxdesign/core/Grid';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useQuery } from '@tanstack/react-query';
import { BoxesIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { client } from '../../app/client';
import { EmptyState } from '../../components/empty-state';
import { PageLayout } from '../../components/shell/page-layout';
import { ProviderDialog } from './provider-dialog';

export function ProvidersPage() {
  const { t } = useTranslation();
  const [editor, setEditor] = useState<{ id?: string }>();
  const list = useQuery({
    queryKey: ['providers', 'list'],
    queryFn: () => client.providers.list(),
    networkMode: 'always',
    retry: false,
  });
  return (
    <PageLayout
      toolbar={{
        right: (
          <Button
            variant="primary"
            icon={<PlusIcon size={16} />}
            label={t('providers.add')}
            onClick={() => setEditor({})}
          />
        ),
      }}
    >
      {list.isPending && <Text role="status">{t('providers.loading')}</Text>}
      {list.isError && (
        <VStack align="start" gap={2}>
          <Text role="alert">{t('providers.loadError')}</Text>
          <Button label={t('common.retry')} isLoading={list.isFetching} onClick={() => void list.refetch()} />
        </VStack>
      )}
      {list.isSuccess && list.data.length === 0 && (
        <EmptyState icon={BoxesIcon} title={t('providers.empty')} />
      )}
      {list.data && list.data.length > 0 && (
        <Grid columns={{ minWidth: 220 }} gap={3}>
          {list.data.map(({ id, name }) => (
            <ClickableCard key={id} label={name} onClick={() => setEditor({ id })}>
              <Text weight="semibold" maxLines={1}>{name}</Text>
            </ClickableCard>
          ))}
        </Grid>
      )}
      {editor && <ProviderDialog id={editor.id} onClose={() => setEditor(undefined)} />}
    </PageLayout>
  );
}

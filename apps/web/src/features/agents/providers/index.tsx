import { Button as AstryxButton } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { List } from '@astryxdesign/core/List';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VisuallyHidden } from '@astryxdesign/core/VisuallyHidden';
import PlusSignIcon from '@hugeicons/core-free-icons/PlusSignIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQuery } from '@tanstack/react-query';
import { CpuIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { providerList } from '../../../app/provider-list';
import { EmptyState } from '../../../components/empty-state';
import { PageLayout } from '../../../components/shell/page-layout';
import { ProviderDialog } from './dialog';
import { ProviderRow } from './row';

export function ProvidersPage() {
  const { t } = useTranslation();
  const title = t('shell.navigation.providers');
  const [editor, setEditor] = useState<{ id?: string }>();
  const list = useQuery(providerList);
  return (
    <PageLayout
      toolbar={{
        left: <VisuallyHidden as="h1">{title}</VisuallyHidden>,
        right: (
          <Button type="button" className="shadcn" aria-haspopup="dialog" onClick={() => setEditor({})}>
            <HugeiconsIcon icon={PlusSignIcon} data-icon="inline-start" strokeWidth={2} aria-hidden="true" />
            {t('providers.add')}
          </Button>
        ),
      }}
    >
      {list.isPending && <Text role="status">{t('providers.loading')}</Text>}
      {list.isError && (
        <VStack align="start" gap={2}>
          <Text role="alert">{t('providers.loadError')}</Text>
          <AstryxButton
            label={t('common.retry')}
            isLoading={list.isFetching}
            onClick={() => void list.refetch()}
          />
        </VStack>
      )}
      {list.isSuccess && list.data.length === 0 && (
        <EmptyState icon={CpuIcon} title={t('providers.empty')} />
      )}
      {list.data && list.data.length > 0 && (
        <Card padding={0} width="100%">
          <List aria-label={title} density="spacious" edge="bleed" hasDividers>
            {list.data.map((provider) => (
              <ProviderRow
                key={provider.id}
                provider={provider}
                onEdit={() => setEditor({ id: provider.id })}
              />
            ))}
          </List>
        </Card>
      )}
      {editor && <ProviderDialog id={editor.id} onClose={() => setEditor(undefined)} />}
    </PageLayout>
  );
}

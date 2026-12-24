import Layers01Icon from '@hugeicons/core-free-icons/Layers01Icon';
import PlusSignIcon from '@hugeicons/core-free-icons/PlusSignIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from '#components/ui/empty';
import { ItemGroup } from '#components/ui/item';
import { providerList } from '../../../app/provider-list';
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
        left: <h1 className="sr-only">{title}</h1>,
        right: (
          <Button type="button" className="shadcn" aria-haspopup="dialog" onClick={() => setEditor({})}>
            <HugeiconsIcon icon={PlusSignIcon} data-icon="inline-start" strokeWidth={2} aria-hidden="true" />
            {t('providers.add')}
          </Button>
        ),
      }}
    >
      {list.isPending && (
        <p role="status" className="shadcn text-xs text-muted-foreground">
          {t('providers.loading')}
        </p>
      )}
      {list.isError && (
        <div className="shadcn mb-3 flex flex-col items-start gap-2 text-xs">
          <p role="alert" className="text-destructive">{t('providers.loadError')}</p>
          <Button variant="outline" disabled={list.isFetching} onClick={() => void list.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      )}
      {list.isSuccess && list.data.length === 0 && (
        <Empty className="shadcn min-h-full">
          <EmptyHeader className="gap-2">
            <EmptyMedia variant="icon" className="size-12 rounded-xl">
              <HugeiconsIcon icon={Layers01Icon} className="size-6" aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle role="heading" aria-level={2} className="text-lg">{t('providers.empty')}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      {list.data && list.data.length > 0 && (
        <ItemGroup
          aria-label={title}
          className="
            shadcn grid
            grid-cols-[auto_minmax(0,1fr)_minmax(max-content,25%)_minmax(max-content,20%)_auto]
            gap-x-2 gap-y-0 overflow-hidden rounded-lg border bg-card/70
          "
        >
          {list.data.map((provider) => (
            <ProviderRow
              key={provider.id}
              provider={provider}
              onEdit={() => setEditor({ id: provider.id })}
            />
          ))}
        </ItemGroup>
      )}
      {editor && <ProviderDialog id={editor.id} onClose={() => setEditor(undefined)} />}
    </PageLayout>
  );
}

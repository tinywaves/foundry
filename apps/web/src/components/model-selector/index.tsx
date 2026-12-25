import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { providerList } from '#app/data/provider-list';
import { Popover, PopoverContent } from '#components/ui/popover';
import { Separator } from '#components/ui/separator';
import { cn } from '#lib/utils';
import { Models } from './models';
import { Providers } from './providers';
import { Trigger } from './trigger';
import { useProviderModels } from './use-provider-models';

type Selection = { providerId: string; modelId: string } | null;

export function ModelSelector({ label, value, onChange, isSaving }: {
  label: string;
  value: Selection;
  onChange: (value: Selection) => void;
  isSaving: boolean;
}) {
  const { t } = useTranslation();
  const list = useQuery(providerList);
  const providers = list.data?.filter(({ enabled }) => enabled) ?? [];
  const selected = providers.find(({ id }) => id === value?.providerId);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>();
  const active = !list.isError && providers.find(({ id }) => id === activeId);
  const saved = useProviderModels(providers, selected);
  const model = saved?.data?.models.find(({ modelId }) => modelId === value?.modelId);
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setActiveId(selected?.id);
        }
        setOpen(next);
      }}
    >
      <Trigger
        label={label}
        provider={selected}
        hasSelection={value !== null}
        isLoadingProviders={list.isPending}
        isSaving={isSaving}
        modelName={saved?.isPending ? t('providers.loadingModels') : model?.name}
        onClear={() => onChange(null)}
      />
      <PopoverContent
        aria-label={label}
        align="end"
        className={cn('flex-row gap-0 overflow-hidden p-0', active
          ? 'w-140'
          : 'w-56')}
      >
        <Providers
          providers={providers}
          activeId={activeId}
          onSelect={setActiveId}
          onRetry={list.isError ? () => void list.refetch() : undefined}
          isFetching={list.isFetching}
        />
        {active && (
          <>
            <Separator orientation="vertical" />
            <Models
              key={active.id}
              providerId={active.id}
              selected={active.id === value?.providerId ? value.modelId : undefined}
              onSelect={(modelId) => {
                onChange({ providerId: active.id, modelId });
                setOpen(false);
              }}
            />
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

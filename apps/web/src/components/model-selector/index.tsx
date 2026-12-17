import { ComplexSelector } from '@astryxdesign/core/ComplexSelector';
import { Divider } from '@astryxdesign/core/Divider';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import * as stylex from '@stylexjs/stylex';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { providerList } from '../../app/provider-list';
import { styles } from './index.stylex';
import { Models } from './models';
import { Providers } from './providers';
import { Trigger } from './trigger';
import { useProviderModels } from './use-provider-models';

type Selection = { providerId: string; modelId: string } | null;

export function ModelSelector({ label, value, onChange, isSaving, xstyle }: {
  label: string;
  value: Selection;
  onChange: (value: Selection) => void;
  isSaving: boolean;
  xstyle?: stylex.StyleXStyles;
}) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLElement>(null);
  const isNarrow = useMediaQuery('(max-width: 640px)');
  const list = useQuery(providerList);
  const providers = list.data?.filter(({ enabled }) => enabled) ?? [];
  const selected = providers.find(({ id }) => id === value?.providerId);
  const [activeId, setActiveId] = useState<string>();
  const active = !list.isError && providers.find(({ id }) => id === activeId);
  const expanded = active && !isNarrow;
  const saved = useProviderModels(providers, selected);
  const model = saved?.data?.models.find(({ modelId }) => modelId === value?.modelId);
  const modelName = saved?.isPending ? t('providers.loadingModels') : model?.name ?? value?.modelId;
  return (
    <ComplexSelector<Selection>
      ref={triggerRef}
      label={label}
      contentXstyle={[styles.popup, expanded && styles.expanded]}
      alignment={isNarrow ? 'start' : 'end'}
      value={value}
      isLoading={isSaving || list.isPending}
      isDisabled={isSaving || list.isPending}
      renderTrigger={(props) => (
        <Trigger
          triggerProps={props}
          xstyle={xstyle}
          provider={selected}
          isLoadingProviders={list.isPending}
          modelName={modelName}
          onClear={() => {
            triggerRef.current?.focus();
            onChange(null);
          }}
        />
      )}
      onChange={onChange}
      onOpenChange={(open) => setActiveId(open ? selected?.id : undefined)}
    >
      {(_, commit, close) => (
        <div {...stylex.props(expanded && styles.columns)}>
          {(!isNarrow || !active) && (
            <Providers
              providers={providers}
              activeId={activeId}
              onSelect={setActiveId}
              onRetry={list.isError ? () => void list.refetch() : undefined}
              isFetching={list.isFetching}
            />
          )}
          {expanded && <Divider orientation="vertical" />}
          {active && (
            <Models
              key={active.id}
              provider={active}
              selected={active.id === value?.providerId ? value.modelId : undefined}
              onBack={isNarrow ? () => setActiveId(undefined) : undefined}
              onSelect={(modelId) => {
                commit({ providerId: active.id, modelId });
                close();
              }}
            />
          )}
        </div>
      )}
    </ComplexSelector>
  );
}

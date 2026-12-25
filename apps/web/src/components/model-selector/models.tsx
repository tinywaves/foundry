import RefreshIcon from '@hugeicons/core-free-icons/RefreshIcon';
import Tick02Icon from '@hugeicons/core-free-icons/Tick02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Column, Option } from './column';
import { useActiveProviderModels } from './use-provider-models';

export function Models({ providerId, selected, onSelect }: {
  providerId: string;
  selected?: string;
  onSelect: (modelId: string) => void;
}) {
  const { t } = useTranslation();
  const query = useActiveProviderModels(providerId);
  const models = query.data?.models ?? [];
  return (
    <Column
      title={t('providers.models')}
      status={models.length === 0 && (
        <p role="status" className="p-2 text-muted-foreground">
          {t(query.isPending ? 'providers.loadingModels' : 'modelSelector.noModels')}
        </p>
      )}
      action={(
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={t(query.isFetching ? 'providers.loadingModels' : 'providers.refreshModels')}
          aria-busy={query.isFetching}
          disabled={query.isFetching}
          focusableWhenDisabled
          onClick={() => void query.refetch()}
        >
          <HugeiconsIcon
            icon={RefreshIcon}
            className="group-aria-busy/button:animate-spin"
            aria-hidden="true"
          />
        </Button>
      )}
    >
      {models.length > 0 && models.map(({ modelId, name }) => (
        <Option key={modelId} selected={selected === modelId} onClick={() => onSelect(modelId)}>
          <span className="flex-1 truncate">{name}</span>
          {selected === modelId && <HugeiconsIcon icon={Tick02Icon} strokeWidth={2} aria-hidden="true" />}
        </Option>
      ))}
    </Column>
  );
}

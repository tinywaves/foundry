import type { ProviderSummary } from '@foundry/contracts';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { ProviderIcon } from '#components/provider-icon';
import { Button } from '#components/ui/button';
import { Column, Option } from './column';

export function Providers({ providers, activeId, onSelect, onRetry, isFetching }: {
  providers: ProviderSummary[];
  activeId?: string;
  onRetry?: () => void;
  isFetching: boolean;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation();
  const title = t('shell.navigation.providers');
  if (onRetry || providers.length === 0) {
    return (
      <Column
        title={title}
        status={(
          <div className="flex flex-col items-start gap-2 p-2">
            <p
              role={onRetry ? 'alert' : 'status'}
              className="text-muted-foreground"
            >
              {t(onRetry ? 'providers.loadError' : 'modelSelector.noProviders')}
            </p>
            {onRetry && (
              <Button variant="outline" size="sm" disabled={isFetching} onClick={onRetry}>
                {t('common.retry')}
              </Button>
            )}
          </div>
        )}
      />
    );
  }
  return (
    <Column title={title}>
      {providers.map(({ id, name, icon }) => (
        <Option key={id} selected={id === activeId} onClick={() => onSelect(id)}>
          <ProviderIcon icon={icon} name={name} size="sm" />
          <span className="flex-1 wrap-anywhere whitespace-normal">{name}</span>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            className="size-3 text-muted-foreground"
            aria-hidden="true"
          />
        </Option>
      ))}
    </Column>
  );
}

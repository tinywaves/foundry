import type { ProviderPreview } from '@foundry/contracts';
import AlertCircleIcon from '@hugeicons/core-free-icons/AlertCircleIcon';
import PlusSignIcon from '@hugeicons/core-free-icons/PlusSignIcon';
import RefreshIcon from '@hugeicons/core-free-icons/RefreshIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { Badge } from '#components/ui/badge';
import { Button } from '#components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { CustomModel } from './custom-model';
import { createModelDraft } from './model-draft';
import type { ModelDraft } from './model-draft';
import { useRemoteModels } from './use-remote-models';

export function Models({ connection, models, errors, onChange, active, onActiveChange, isDisabled }: {
  connection: ProviderPreview;
  models: ModelDraft[];
  errors?: Set<string>;
  onChange: (models: ModelDraft[]) => void;
  active?: string;
  onActiveChange: (key?: string) => void;
  isDisabled: boolean;
}) {
  const { t } = useTranslation();
  const remote = useRemoteModels(connection);
  const customIds = new Set(models.map((model) => model.modelId.trim()));
  const isLoading = remote.status === 'loading';

  function update(draft: ModelDraft) {
    onChange(models.map((item) => (item.key === draft.key ? draft : item)));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <span className="font-medium">{t('providers.models')}</span>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label={t(isLoading ? 'providers.loadingModels' : 'providers.refreshModels')}
          disabled={isDisabled || !remote.canRefresh || isLoading}
          aria-busy={isLoading}
          onClick={remote.refresh}
        >
          <HugeiconsIcon
            icon={RefreshIcon}
            className="group-aria-busy/button:animate-spin"
            aria-hidden="true"
          />
        </Button>
        {remote.status === 'error' && (
          <Tooltip>
            <TooltipTrigger
              aria-label={t('providers.modelsError')}
              type="button"
              className="text-destructive"
            >
              <HugeiconsIcon icon={AlertCircleIcon} className="size-3.5" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent role="tooltip">{t('providers.modelsError')}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {remote.models.filter((model) => !customIds.has(model.modelId)).map(({ modelId, name }) => (
          <Tooltip key={modelId}>
            <TooltipTrigger
              render={(
                <Badge
                  variant="secondary"
                  className="max-w-full"
                />
              )}
            >
              <span className="truncate">{name}</span>
            </TooltipTrigger>
            <TooltipContent role="tooltip" className="wrap-anywhere">{modelId}</TooltipContent>
          </Tooltip>
        ))}
        {models.map((draft) => (
          <CustomModel
            key={draft.key}
            draft={draft}
            isOpen={active === draft.key}
            isDisabled={isDisabled}
            isInvalid={errors?.has(draft.key)}
            onOpenChange={(isOpen) => onActiveChange(isOpen ? draft.key : undefined)}
            onChange={update}
            onRemove={() => {
              onChange(models.filter((item) => item.key !== draft.key));
              onActiveChange();
            }}
          />
        ))}
        <Badge
          variant="outline"
          className="border-dashed border-muted-foreground/50"
          render={<Button type="button" variant="outline" size="xs" disabled={isDisabled} />}
          onClick={() => {
            const draft = createModelDraft();
            onChange([...models, draft]);
            onActiveChange(draft.key);
          }}
        >
          <HugeiconsIcon icon={PlusSignIcon} data-icon="inline-start" aria-hidden="true" />
          {t('providers.addModel')}
        </Badge>
      </div>
      {!!errors?.size && !active && <p role="alert" className="text-destructive">{t('providers.invalidModels')}</p>}
    </div>
  );
}

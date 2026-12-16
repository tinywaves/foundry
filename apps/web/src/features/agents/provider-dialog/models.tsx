import { Button } from '@astryxdesign/core/Button';
import { FieldStatus } from '@astryxdesign/core/Field';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { Token } from '@astryxdesign/core/Token';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import type { ProviderPreview } from '@foundry/contracts';
import * as stylex from '@stylexjs/stylex';
import { CircleAlertIcon, PlusIcon, RefreshCwIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CustomModel } from './custom-model';
import { createModelDraft } from './model-draft';
import type { ModelDraft } from './model-draft';
import { useRemoteModels } from './use-remote-models';

const styles = stylex.create({
  add: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
  },
});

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

  function update(draft: ModelDraft) {
    onChange(models.map((item) => (item.key === draft.key ? draft : item)));
  }

  return (
    <VStack gap={2}>
      <HStack gap={1.5} align="center">
        <Text type="label" weight="semibold">{t('providers.models')}</Text>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          isIconOnly
          icon={<RefreshCwIcon size={14} />}
          label={t(remote.status === 'loading' ? 'providers.loadingModels' : 'providers.refreshModels')}
          isDisabled={isDisabled || !remote.canRefresh}
          isLoading={remote.status === 'loading'}
          onClick={remote.refresh}
        />
        {remote.status === 'error' && (
          <Tooltip content={t('providers.modelsError')}>
            <CircleAlertIcon size={14} aria-label={t('providers.modelsError')} />
          </Tooltip>
        )}
      </HStack>
      <HStack gap={1.5} wrap="wrap" align="center">
        {remote.models.filter((model) => !customIds.has(model.modelId)).map(({ modelId, name }) => (
          <Tooltip key={modelId} content={modelId}>
            <Token label={name} color="gray" />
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
        <Token
          label={t('providers.addModel')}
          icon={<PlusIcon size={12} />}
          xstyle={styles.add}
          isDisabled={isDisabled}
          onClick={() => {
            const draft = createModelDraft();
            onChange([...models, draft]);
            onActiveChange(draft.key);
          }}
        />
      </HStack>
      {!!errors?.size && !active && <FieldStatus type="error" variant="detached" message={t('providers.invalidModels')} />}
    </VStack>
  );
}

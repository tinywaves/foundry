import { Popover } from '@astryxdesign/core/Popover';
import { VStack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Token } from '@astryxdesign/core/Token';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { useTranslation } from 'react-i18next';
import type { ModelDraft } from './model-draft';

export function CustomModel({ draft, isOpen, isDisabled, isInvalid, onOpenChange, onChange, onRemove }: {
  draft: ModelDraft;
  isOpen: boolean;
  isDisabled: boolean;
  isInvalid?: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onChange: (draft: ModelDraft) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const id = draft.modelId.trim();
  const label = draft.name.trim() || id || t('providers.modelName');
  return (
    <Popover
      label={label}
      width={260}
      isModal={false}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      content={(
        <VStack gap={3}>
          <TextInput
            hasAutoFocus
            isRequired
            label={t('providers.modelId')}
            value={draft.modelId}
            status={isInvalid ? { type: 'error', message: t('providers.invalidModels') } : undefined}
            onChange={(modelId) => onChange({ ...draft, modelId })}
          />
          <TextInput
            label={t('providers.modelName')}
            value={draft.name}
            placeholder={id}
            onChange={(name) => onChange({ ...draft, name })}
          />
        </VStack>
      )}
    >
      {(trigger) => (
        <Tooltip content={id} isEnabled={!isOpen && Boolean(id)}>
          <Token {...trigger} label={label} color="blue" isDisabled={isDisabled} onRemove={onRemove} />
        </Tooltip>
      )}
    </Popover>
  );
}

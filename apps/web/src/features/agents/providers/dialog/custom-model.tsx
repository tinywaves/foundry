import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { Badge } from '#components/ui/badge';
import { Button } from '#components/ui/button';
import { Field } from '#components/ui/field';
import { Input } from '#components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '#components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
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
    <Badge
      variant="secondary"
      role="group"
      className="
        max-w-full gap-0 border-0 p-0
        [--secondary-foreground:var(--color-blue-800)]
        [--secondary:var(--color-blue-100)]
        *:focus-visible:ring-inset
        dark:[--secondary-foreground:var(--color-blue-300)]
        dark:[--secondary:var(--color-blue-950)]
      "
    >
      <Popover open={isOpen} onOpenChange={onOpenChange}>
        <Tooltip disabled={!id || isOpen}>
          <TooltipTrigger
            render={(
              <PopoverTrigger
                render={(
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    className="min-w-0 shrink"
                    aria-invalid={isInvalid || undefined}
                    disabled={isDisabled}
                  />
                )}
              />
            )}
          >
            <span className="truncate">{label}</span>
          </TooltipTrigger>
          <TooltipContent role="tooltip" className="wrap-anywhere">{id}</TooltipContent>
        </Tooltip>
        {isOpen && (
          <PopoverContent align="start" aria-label={label}>
            <Field label={t('providers.modelId')} required error={isInvalid ? t('providers.invalidModels') : undefined}>
              <Input required value={draft.modelId} onChange={(event) => onChange({ ...draft, modelId: event.target.value })} />
            </Field>
            <Field label={t('providers.modelName')}>
              <Input value={draft.name} placeholder={id} onChange={(event) => onChange({ ...draft, name: event.target.value })} />
            </Field>
          </PopoverContent>
        )}
      </Popover>
      <Button
        type="button"
        size="icon-xs"
        variant="secondary"
        className="rounded-full"
        disabled={isDisabled}
        aria-label={t('providers.removeModel', { name: label })}
        onClick={onRemove}
      >
        <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden="true" />
      </Button>
    </Badge>
  );
}

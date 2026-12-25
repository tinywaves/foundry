import type { ProviderSummary } from '@foundry/contracts';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import Loading02Icon from '@hugeicons/core-free-icons/Loading02Icon';
import UnfoldMoreIcon from '@hugeicons/core-free-icons/UnfoldMoreIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ProviderIcon } from '#components/provider-icon';
import { Button } from '#components/ui/button';
import { PopoverTrigger } from '#components/ui/popover';
import { cn } from '#lib/utils';

export function Trigger({ label, provider, hasSelection, isLoadingProviders, isSaving, modelName, onClear }: {
  label: string;
  provider?: ProviderSummary;
  hasSelection: boolean;
  isLoadingProviders: boolean;
  isSaving: boolean;
  modelName?: string;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isBusy = isLoadingProviders || isSaving;
  const canClear = hasSelection && !isBusy;
  const placeholder = hasSelection ? 'modelSelector.unavailable' : 'modelSelector.select';
  return (
    <div className="relative">
      <PopoverTrigger
        ref={triggerRef}
        role="combobox"
        aria-label={label}
        aria-haspopup="dialog"
        aria-busy={isBusy}
        aria-disabled={isBusy}
        disabled={isBusy}
        render={<Button variant="outline" focusableWhenDisabled />}
        className={cn(
          `
            h-auto min-h-7 max-w-xs min-w-48 gap-1.5 border-input bg-input/20
            py-1 text-left leading-4 font-normal
          `,
          canClear && 'pr-7',
        )}
      >
        {provider && modelName
          ? (
              <>
                {provider.icon && <ProviderIcon icon={provider.icon} name={provider.name} size="sm" />}
                <span className="flex-1 wrap-anywhere whitespace-normal">
                  <span className="text-muted-foreground">{`${provider.name} / `}</span>
                  {modelName}
                </span>
              </>
            )
          : (
              <span className="flex-1 text-muted-foreground">
                {t(isLoadingProviders ? 'providers.loading' : placeholder)}
              </span>
            )}
        {isBusy && <HugeiconsIcon icon={Loading02Icon} className="animate-spin" aria-hidden="true" />}
        {!isBusy && !canClear && (
          <HugeiconsIcon
            icon={UnfoldMoreIcon}
            className="text-muted-foreground"
            aria-hidden="true"
          />
        )}
      </PopoverTrigger>
      {canClear && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('modelSelector.clear')}
          className="
            absolute top-1/2 right-0.5 -translate-y-1/2 text-muted-foreground
          "
          onClick={() => {
            triggerRef.current?.focus();
            onClear();
          }}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}

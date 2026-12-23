import Delete02Icon from '@hugeicons/core-free-icons/Delete02Icon';
import Loading02Icon from '@hugeicons/core-free-icons/Loading02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '#components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';

interface DeleteProviderProps {
  name: string;
  isDisabled: boolean;
  disabledMessage?: string;
  isDeleting: boolean;
  hasError: boolean;
  onDelete: () => void;
  onReset: () => void;
}

export function DeleteProvider({
  name,
  isDisabled,
  disabledMessage,
  isDeleting,
  hasError,
  onDelete,
  onReset,
}: DeleteProviderProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const label = t('providers.deleteLabel', { name });
  const title = t('providers.deleteTitle', { name });
  function change(shouldOpen: boolean) {
    if (isDeleting) {
      return;
    }
    setIsOpen(shouldOpen);
    onReset();
  }
  return (
    <Popover open={isOpen} onOpenChange={change}>
      <Tooltip disabled={isOpen || (isDisabled && !disabledMessage)}>
        <TooltipTrigger
          render={(
            <PopoverTrigger
              disabled={isDisabled}
              render={(
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  aria-label={label}
                  focusableWhenDisabled={!!disabledMessage}
                  className="
                    text-muted-foreground
                    not-aria-disabled:hover:text-destructive
                    aria-disabled:cursor-not-allowed aria-disabled:opacity-50
                  "
                />
              )}
            />
          )}
        >
          <HugeiconsIcon icon={Delete02Icon} aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent role="tooltip" className="wrap-anywhere">{disabledMessage ?? label}</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" aria-label={title} className="gap-3 p-3">
        <p className="font-medium wrap-anywhere">{title}</p>
        {hasError && <p role="alert" className="text-destructive">{t('providers.deleteError')}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={isDeleting} onClick={() => change(false)}>
            {t('providers.cancel')}
          </Button>
          <Button variant="destructive" disabled={isDisabled || isDeleting} aria-busy={isDeleting} onClick={onDelete}>
            {isDeleting && (
              <HugeiconsIcon
                icon={Loading02Icon}
                className="animate-spin"
                aria-hidden="true"
              />
            )}
            <span>{t('providers.delete')}</span>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

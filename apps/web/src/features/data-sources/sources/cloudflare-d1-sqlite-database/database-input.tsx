import { Autocomplete } from '@base-ui/react/autocomplete';
import { Field } from '@base-ui/react/field';
import type { D1Credentials } from '@foundry/contracts';
import AlertCircleIcon from '@hugeicons/core-free-icons/AlertCircleIcon';
import ArrowDown01Icon from '@hugeicons/core-free-icons/ArrowDown01Icon';
import DatabaseIcon from '@hugeicons/core-free-icons/DatabaseIcon';
import RefreshIcon from '@hugeicons/core-free-icons/RefreshIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { Empty } from '#components/empty';
import { Loading } from '#components/loading';
import { Button } from '#components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#components/ui/input-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { useD1Databases } from './use-databases';

export function D1DatabaseInput({ value, onChange, accountId, apiToken, disabled }: D1Credentials & {
  value: string;
  onChange: (id: string) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const { databases, isLoading, hasError, canLoad, refresh } = useD1Databases({ accountId, apiToken });

  return (
    <Field.Root className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <Field.Label
          className="flex items-center gap-1 text-xs font-medium select-none"
        >
          Database ID
          <span aria-hidden="true" className="text-destructive">*</span>
        </Field.Label>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          className="size-4"
          aria-label={t(isLoading ? 'sources.loadingDatabases' : 'sources.refreshDatabases')}
          aria-busy={isLoading}
          disabled={disabled || !canLoad || isLoading}
          onClick={refresh}
        >
          <HugeiconsIcon
            icon={RefreshIcon}
            className="group-aria-busy/button:animate-spin"
            aria-hidden="true"
          />
        </Button>
        {hasError && (
          <Tooltip>
            <TooltipTrigger
              aria-label={t('sources.databasesError')}
              type="button"
              className="text-destructive"
            >
              <HugeiconsIcon icon={AlertCircleIcon} className="size-3.5" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent role="tooltip">{t('sources.databasesError')}</TooltipContent>
          </Tooltip>
        )}
      </div>
      <Autocomplete.Root
        mode="none"
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        onOpenChange={(open, details) => {
          if (open && (!canLoad || (details.reason !== 'trigger-press' && details.reason !== 'list-navigation'))) {
            details.cancel();
          }
        }}
      >
        <Autocomplete.InputGroup render={<InputGroup />}>
          <Autocomplete.Input spellCheck={false} render={<InputGroupInput />} />
          <InputGroupAddon align="inline-end">
            <Autocomplete.Trigger
              render={<InputGroupButton size="icon-xs" />}
              aria-labelledby={undefined}
              aria-label={t('sources.listDatabases')}
              disabled={!canLoad || disabled}
            >
              <HugeiconsIcon icon={ArrowDown01Icon} strokeWidth={2} aria-hidden="true" />
            </Autocomplete.Trigger>
          </InputGroupAddon>
        </Autocomplete.InputGroup>
        <Autocomplete.Portal>
          <Autocomplete.Positioner className="isolate z-50" sideOffset={4}>
            <Autocomplete.Popup
              className="
                shadcn max-h-(--available-height) w-(--anchor-width)
                overflow-y-auto rounded-lg bg-popover p-1 text-xs
                text-popover-foreground shadow-md ring-1 ring-foreground/10
                outline-hidden
              "
            >
              <Autocomplete.Status>
                {!databases && <Loading compact title={t('sources.loadingDatabases')} />}
                {databases?.length === 0 && <Empty compact icon={DatabaseIcon} title={t('sources.noDatabases')} />}
              </Autocomplete.Status>
              <Autocomplete.List>
                {databases?.map(({ id, name }) => (
                  <Autocomplete.Item
                    key={id}
                    value={id}
                    className="
                      flex cursor-default flex-col gap-0.5 rounded-md px-2
                      py-1.5 outline-hidden select-none
                      data-highlighted:bg-accent
                      data-highlighted:text-accent-foreground
                    "
                  >
                    <span className="truncate">{name}</span>
                    <span
                      className="font-mono wrap-anywhere text-muted-foreground"
                    >
                      {id}
                    </span>
                  </Autocomplete.Item>
                ))}
              </Autocomplete.List>
            </Autocomplete.Popup>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      </Autocomplete.Root>
    </Field.Root>
  );
}

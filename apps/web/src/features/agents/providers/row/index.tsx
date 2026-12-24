import { ApiError } from '@foundry/client';
import type { ProviderSummary } from '@foundry/contracts';
import Layers01Icon from '@hugeicons/core-free-icons/Layers01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '#components/ui/badge';
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '#components/ui/item';
import { Switch } from '#components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { client, queryClient } from '../../../../app/client';
import { providerList } from '../../../../app/provider-list';
import { useNotifications } from '../../../notifications/use-notifications';
import { protocols } from '../protocols';
import { DeleteProvider } from './delete-provider';
import { ProviderIcon } from './provider-icon';

export function ProviderRow({
  provider,
  onEdit,
}: {
  provider: ProviderSummary;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const { id, name, icon, baseUrl, protocol, enabled, customModelCount, inUse } = provider;
  const isSwitchLocked = inUse && enabled;
  function reportError(error: Error, fallback?: string) {
    if (error instanceof ApiError && error.code === 'PROVIDER_IN_USE') {
      void queryClient.invalidateQueries({ queryKey: providerList.queryKey });
      notifications.inApp({ type: 'error', body: t('providers.inUse') });
    } else if (fallback) {
      notifications.inApp({ type: 'error', body: fallback });
    }
  }
  const toggle = useMutation({
    networkMode: 'always',
    mutationFn: (isEnabled: boolean) => client.providers.setEnabled(id, isEnabled),
    onSuccess: (change) => {
      queryClient.setQueryData(providerList.queryKey, (rows) => rows?.map((row) => (
        row.id === id ? { ...row, enabled: change.enabled } : row
      )));
    },
    onError: (error) => reportError(error, t('providers.toggleError', { name })),
  });
  const remove = useMutation({
    networkMode: 'always',
    mutationFn: () => client.providers.delete(id),
    onError: (error) => reportError(error),
    onSuccess: () => {
      queryClient.setQueryData(
        providerList.queryKey,
        (rows) => rows?.filter((row) => row.id !== id),
      );
      notifications.inApp({ body: t('providers.deleted', { name }) });
    },
  });
  const isBusy = toggle.isPending || remove.isPending;
  const switchTip = isSwitchLocked ? t('providers.inUse') : t(enabled ? 'providers.disable' : 'providers.enable', { name });

  return (
    <Item
      role="listitem"
      className="
        relative flex-nowrap gap-2 rounded-none border-0 py-2
        not-first:before:absolute not-first:before:top-0
        not-first:before:right-3 not-first:before:left-13 not-first:before:h-px
        not-first:before:bg-border
        hover:bg-muted/60
      "
    >
      <ItemMedia>
        <ProviderIcon icon={icon} name={name} />
      </ItemMedia>
      <ItemContent className="min-w-0 gap-0.5">
        <ItemTitle className="max-w-full text-sm/4.5">
          <button
            type="button"
            className="
              truncate text-left outline-none
              after:absolute after:inset-0
              focus-visible:after:rounded-lg focus-visible:after:inset-ring-2
              focus-visible:after:inset-ring-ring
            "
            aria-haspopup="dialog"
            disabled={isBusy}
            onClick={onEdit}
          >
            {name}
          </button>
        </ItemTitle>
        <ItemDescription className="truncate text-xs/4" dir="ltr">{baseUrl}</ItemDescription>
      </ItemContent>
      <div
        className="
          grid min-w-42 shrink-0 items-center gap-0.5
          @3xl:grid-cols-[25cqw_20cqw] @3xl:gap-3
        "
      >
        <Badge
          variant="secondary"
          className="
            h-4.5 rounded-md px-1.5 text-[0.6875rem] text-foreground/80
          "
        >
          {protocols[protocol].label}
        </Badge>
        <span
          className="
            flex items-center gap-1.5 text-xs/4 whitespace-nowrap
            text-muted-foreground tabular-nums
          "
        >
          <HugeiconsIcon icon={Layers01Icon} className="size-3.5" aria-hidden="true" />
          {t('providers.customModels', { count: customModelCount })}
        </span>
      </div>
      <ItemActions
        className="
          relative gap-3 pl-3
          before:absolute before:left-0 before:h-5 before:w-px before:bg-border
        "
      >
        <Tooltip disabled={isBusy}>
          <TooltipTrigger
            render={(
              <Switch
                aria-label={t('providers.enable', { name })}
                aria-busy={toggle.isPending}
                className="motion-safe:aria-busy:animate-pulse"
                tabIndex={isBusy ? -1 : 0}
                checked={toggle.isPending ? toggle.variables : enabled}
                disabled={isSwitchLocked || isBusy}
                onCheckedChange={(next) => toggle.mutate(next)}
              />
            )}
          />
          <TooltipContent role="tooltip" className="wrap-anywhere">{switchTip}</TooltipContent>
        </Tooltip>
        <DeleteProvider
          key={inUse ? 'in-use' : 'available'}
          name={name}
          isDisabled={inUse || toggle.isPending}
          disabledMessage={inUse ? t('providers.inUse') : undefined}
          isDeleting={remove.isPending}
          hasError={remove.isError}
          onDelete={() => remove.mutate()}
          onReset={remove.reset}
        />
      </ItemActions>
    </Item>
  );
}

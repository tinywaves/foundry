import { useAppShellMobile } from '@astryxdesign/core/AppShell';
import { ListItem } from '@astryxdesign/core/List';
import { HStack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { ApiError } from '@foundry/client';
import type { ProviderSummary } from '@foundry/contracts';
import * as stylex from '@stylexjs/stylex';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { client, queryClient } from '../../../../app/client';
import { providerList } from '../../../../app/provider-list';
import { useNotifications } from '../../../notifications/use-notifications';
import { protocols } from '../protocols';
import { DeleteProvider } from './delete-provider';
import { styles } from './index.stylex';
import { ProviderIcon } from './provider-icon';

export function ProviderRow({
  provider,
  onEdit,
}: {
  provider: ProviderSummary;
  onEdit: () => void;
}) {
  const { t } = useTranslation();
  const { isMobile } = useAppShellMobile();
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
  const switchTip = t(enabled ? 'providers.disable' : 'providers.enable', { name });

  return (
    <ListItem
      xstyle={[styles.row, isMobile && styles.mobileRow]}
      align={isMobile ? 'start' : 'center'}
      startContent={<ProviderIcon icon={icon} name={name} />}
      label={(
        <span {...stylex.props(styles.content)}>
          <Text weight="semibold" maxLines={1}>{name}</Text>
          <span {...stylex.props(styles.metadata)}>
            <Text type="supporting" maxLines={1} xstyle={styles.url} dir="ltr">{baseUrl}</Text>
            <Text type="supporting" xstyle={styles.metadataItem}>{protocols[protocol].label}</Text>
            <Text type="supporting" hasTabularNumbers xstyle={styles.metadataItem}>
              {t('providers.customModels', { count: customModelCount })}
            </Text>
          </span>
        </span>
      )}
      endContent={(
        <HStack align="center" gap={3} width={isMobile ? '100cqw' : undefined} justify="end">
          <Tooltip
            content={switchTip}
            focusTrigger="always"
            isEnabled={!isSwitchLocked && !toggle.isPending && !remove.isPending}
          >
            <Switch
              label={t('providers.enable', { name })}
              isLabelHidden
              size="sm"
              value={toggle.isPending ? toggle.variables : enabled}
              isLoading={toggle.isPending}
              isDisabled={isSwitchLocked || remove.isPending}
              disabledMessage={isSwitchLocked ? t('providers.inUse') : undefined}
              onChange={(next) => toggle.mutate(next)}
            />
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
        </HStack>
      )}
      onClick={() => {
        if (!toggle.isPending && !remove.isPending) {
          onEdit();
        }
      }}
    />
  );
}

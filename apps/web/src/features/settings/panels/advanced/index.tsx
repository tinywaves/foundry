import { Button } from '@astryxdesign/core/Button';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { systemProxy } from '@foundry/contracts';
import { NetworkIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../../app/settings';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';

export function AdvancedPanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  if (query.isPending) {
    return <Text role="status">{t('settings.loading')}</Text>;
  }
  if (!query.data) {
    return (
      <VStack gap={2}>
        <Text role="alert">{t('settings.loadError')}</Text>
        <Button label={t('common.retry')} isLoading={query.isFetching} onClick={() => void query.refetch()} />
      </VStack>
    );
  }
  return (
    <SettingsCard title="settings.advanced.network">
      <SettingsRow
        icon={NetworkIcon}
        title="settings.advanced.proxy.label"
        description="settings.advanced.proxy.description"
        control={(
          <Switch
            label={t('settings.advanced.proxy.label')}
            isLabelHidden
            value={query.data[systemProxy] === 'on'}
            isDisabled={save.isPending}
            onChange={(checked) => save.mutate({ key: systemProxy, value: checked ? 'on' : 'off' })}
          />
        )}
      />
    </SettingsCard>
  );
}

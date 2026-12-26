import { inAppEnabled, systemProxy } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '#app/data/settings';
import { Button } from '#components/ui/button';
import { Switch } from '#components/ui/switch';
import { SettingsCard } from '../../../shared/settings-card';
import { SettingsRow } from '../../../shared/settings-row';
import { useSaveSetting } from '../../../shared/use-save-setting';
import { SoftwareUpdate } from './software-update';

export function AdvancedPanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  if (query.isPending) {
    return <p role="status" className="text-muted-foreground">{t('settings.loading')}</p>;
  }
  if (!query.data) {
    return (
      <div className="flex items-center justify-between gap-4">
        <p role="alert" className="text-destructive">{t('settings.loadError')}</p>
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <SoftwareUpdate />
      <SettingsCard title="settings.advanced.network">
        <SettingsRow
          title="settings.advanced.proxy.label"
          description="settings.advanced.proxy.description"
          control={(
            <Switch
              aria-label={t('settings.advanced.proxy.label')}
              checked={query.data[systemProxy] === 'on'}
              disabled={save.isPending}
              onCheckedChange={(checked) => save.mutate({
                key: systemProxy,
                value: checked ? 'on' : 'off',
              })}
            />
          )}
          detail={save.isError && query.data[inAppEnabled] === 'off' && (
            <p role="alert" className="text-destructive">{t('settings.saveError')}</p>
          )}
        />
      </SettingsCard>
    </div>
  );
}

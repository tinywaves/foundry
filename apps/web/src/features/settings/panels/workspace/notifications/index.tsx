import { desktopEnabled, desktopPreview, desktopSound, inAppEnabled } from '@foundry/contracts';
import type { SettingKey } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '#app/data/settings';
import { Button } from '#components/ui/button';
import { Switch } from '#components/ui/switch';
import { prepareDesktopNotifications } from '../../../../notifications/desktop';
import { useNotifications } from '../../../../notifications/use-notifications';
import { SettingsCard } from '../../../shared/settings-card';
import { SettingsRow } from '../../../shared/settings-row';
import { useSaveSetting } from '../../../shared/use-save-setting';
import { ChannelRow } from './channel-row';
import { NotificationSelect } from './notification-select';

export function NotificationsPanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  const notifications = useNotifications();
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

  const settings = query.data;
  const isInAppEnabled = settings[inAppEnabled] === 'on';
  const isDesktopEnabled = settings[desktopEnabled] === 'on';
  function change(key: SettingKey, value: string) {
    if (save.isPending || settings[key] === value) {
      return;
    }
    const onSuccess = key === desktopEnabled && value === 'on'
      ? prepareDesktopNotifications(t('notifications.desktopEnabled'))
      : undefined;
    save.mutate({ key, value }, { onSuccess });
  }

  return (
    <div className="flex flex-col gap-5" aria-busy={save.isPending}>
      <SettingsCard title="settings.notifications.inApp.title">
        <ChannelRow
          channel="inApp"
          enabled={isInAppEnabled}
          disabled={save.isPending}
          onChange={(checked) => change(inAppEnabled, checked ? 'on' : 'off')}
          onTest={() => notifications.inApp({ body: t('notifications.test'), id: 'in-app-test' })}
        />
        <NotificationSelect name="position" disabled={!isInAppEnabled || save.isPending} onChange={change} />
        <NotificationSelect name="duration" disabled={!isInAppEnabled || save.isPending} onChange={change} />
      </SettingsCard>
      <SettingsCard title="settings.notifications.desktop.title">
        <ChannelRow
          channel="desktop"
          enabled={isDesktopEnabled}
          disabled={save.isPending}
          onChange={(checked) => change(desktopEnabled, checked ? 'on' : 'off')}
          onTest={() => void notifications.testDesktop()}
        />
        <NotificationSelect name="when" disabled={!isDesktopEnabled || save.isPending} onChange={change} />
        <SettingsRow
          title="settings.notifications.sound.label"
          description="settings.notifications.sound.description"
          control={(
            <Switch
              aria-label={t('settings.notifications.sound.label')}
              checked={settings[desktopSound] === 'on'}
              disabled={!isDesktopEnabled || save.isPending}
              onCheckedChange={(checked) => change(desktopSound, checked ? 'on' : 'off')}
            />
          )}
        />
        <SettingsRow
          title="settings.notifications.previews.label"
          description="settings.notifications.previews.description"
          control={(
            <Switch
              aria-label={t('settings.notifications.previews.label')}
              checked={settings[desktopPreview] === 'on'}
              disabled={!isDesktopEnabled || save.isPending}
              onCheckedChange={(checked) => change(desktopPreview, checked ? 'on' : 'off')}
            />
          )}
        />
      </SettingsCard>
      {save.isError && !isInAppEnabled && (
        <p role="alert" className="text-destructive">{t('settings.saveError')}</p>
      )}
    </div>
  );
}

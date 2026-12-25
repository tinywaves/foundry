import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Switch } from '#components/ui/switch';
import { SettingsRow } from '../../../shared/settings-row';

export function ChannelRow({ channel, enabled, disabled, onChange, onTest }: {
  channel: 'inApp' | 'desktop';
  enabled: boolean;
  disabled: boolean;
  onChange: (isChecked: boolean) => void;
  onTest: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SettingsRow
      title="settings.notifications.show"
      description={`settings.notifications.${channel}.description`}
      control={(
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="sm"
            aria-label={t(`settings.notifications.${channel}.sendTest`)}
            disabled={!enabled || disabled}
            onClick={onTest}
          >
            {t('settings.notifications.sendTest')}
          </Button>
          <Switch
            aria-label={t(`settings.notifications.${channel}.show`)}
            checked={enabled}
            disabled={disabled}
            onCheckedChange={onChange}
          />
        </div>
      )}
    />
  );
}

import { definitions, desktopWhen, inAppDuration, inAppPosition } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSetting } from '#app/data/settings';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#components/ui/select';
import { SettingsRow } from '../../../shared/settings-row';

const keys = { position: inAppPosition, duration: inAppDuration, when: desktopWhen } as const;
const labels = {
  'top-left': 'settings.notifications.position.topLeft',
  'top-center': 'settings.notifications.position.topCenter',
  'top-right': 'settings.notifications.position.topRight',
  'bottom-left': 'settings.notifications.position.bottomLeft',
  'bottom-center': 'settings.notifications.position.bottomCenter',
  'bottom-right': 'settings.notifications.position.bottomRight',
  'manual': 'settings.notifications.duration.manual',
  'always': 'settings.notifications.when.always',
  'unfocused': 'settings.notifications.when.unfocused',
} as const;

export function NotificationSelect({ name, disabled, onChange }: {
  name: keyof typeof keys;
  disabled: boolean;
  onChange: (key: typeof keys[keyof typeof keys], value: string) => void;
}) {
  const { t } = useTranslation();
  const key = keys[name];
  const current = useSetting(key);
  const items = definitions[key].choices.map((value) => ({
    value,
    label: value === '3' || value === '5' || value === '10'
      ? t('settings.notifications.duration.seconds', { count: Number(value) })
      : t(labels[value]),
  }));

  return (
    <SettingsRow
      title={`settings.notifications.${name}.label`}
      description={`settings.notifications.${name}.description`}
      control={(
        <Select
          items={items}
          value={current}
          disabled={disabled}
          onValueChange={(value) => {
            if (value) {
              onChange(key, value);
            }
          }}
        >
          <SelectTrigger className="w-48" aria-label={t(`settings.notifications.${name}.label`)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {items.map(({ value, label }) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    />
  );
}

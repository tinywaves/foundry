import ComputerIcon from '@hugeicons/core-free-icons/ComputerIcon';
import Moon02Icon from '@hugeicons/core-free-icons/Moon02Icon';
import Sun01Icon from '@hugeicons/core-free-icons/Sun01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#components/ui/select';
import { useTheme } from '#app/theme/use-theme';
import { useNotifications } from '../../../../../notifications/use-notifications';
import { SettingsRow } from '../../../../shared/settings-row';

const choices = [
  { value: 'light', label: 'settings.appearance.theme.light', icon: Sun01Icon },
  { value: 'dark', label: 'settings.appearance.theme.dark', icon: Moon02Icon },
  { value: 'system', label: 'common.system', icon: ComputerIcon },
] as const;

export function ColorTheme() {
  const { t } = useTranslation();
  const { theme, setTheme, isSaving } = useTheme();
  const notifications = useNotifications();
  const items = choices.map(({ value, label, icon }) => ({
    value,
    label: (
      <span className="flex items-center gap-2">
        <HugeiconsIcon
          icon={icon}
          strokeWidth={1.8}
          className="text-muted-foreground"
          aria-hidden="true"
        />
        {t(label)}
      </span>
    ),
  }));
  return (
    <SettingsRow
      title="settings.appearance.theme.label"
      description="settings.appearance.theme.description"
      control={(
        <Select
          items={items}
          value={theme}
          onValueChange={(value) => {
            if (value) {
              setTheme(value, () => notifications.inApp({ type: 'error', body: t('settings.saveError') }));
            }
          }}
        >
          <SelectTrigger
            className="w-48"
            aria-label={t('settings.appearance.theme.label')}
            aria-busy={isSaving}
          >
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

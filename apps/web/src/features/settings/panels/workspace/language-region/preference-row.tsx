import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#components/ui/select';
import { SettingsRow } from '../../../shared/settings-row';

export function PreferenceRow({ name, items, value, disabled, onChange, detail }: {
  name: 'language' | 'region.timeZone' | 'region.timeFormat';
  items: Array<{ value: string; label: ReactNode }>;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  detail?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <SettingsRow
      title={`settings.${name}.label`}
      description={`settings.${name}.description`}
      control={(
        <Select
          items={items}
          value={value}
          disabled={disabled}
          onValueChange={(next) => {
            if (next) {
              onChange(next);
            }
          }}
        >
          <SelectTrigger className="w-48" aria-label={t(`settings.${name}.label`)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {items.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      detail={detail}
    />
  );
}

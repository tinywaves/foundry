import { definitions, inAppEnabled, language, timeFormat, timeZone } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '#app/data/settings';
import { Button } from '#components/ui/button';
import { SettingsCard } from '../../../shared/settings-card';
import { useSaveSetting } from '../../../shared/use-save-setting';
import { PreferenceRow } from './preference-row';
import { systemTimeZone, timeZoneChoices, utcOffset, zoneLabels } from './time';
import { TimePreview } from './time-preview';
import { useClock } from './use-clock';

const formats = definitions[timeFormat].choices.map((value) => ({ value, label: value }));

export function LanguagePanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  const now = useClock(60_000);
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
  const languages = definitions[language].choices.map((value) => ({
    value,
    label: value === 'system'
      ? t('common.system')
      : <span lang={value}>{t('settings.language.nativeName', { lng: value })}</span>,
  }));
  const zone = settings[timeZone] === 'system' ? systemTimeZone() : settings[timeZone];
  const zones = timeZoneChoices(settings[timeZone]).map((value) => {
    const name = t(zoneLabels[value]);
    const label = value === 'system' || value === 'UTC'
      ? name
      : t('settings.region.timeZone.withOffset', { name, offset: utcOffset(value, now) });
    return { value, label };
  });

  function preference(key: typeof language | typeof timeZone | typeof timeFormat) {
    return {
      value: settings[key],
      disabled: save.isPending,
      onChange(value: string) {
        if (value !== settings[key] && !save.isPending) {
          save.mutate({ key, value });
        }
      },
    };
  }

  return (
    <div className="flex flex-col gap-5" aria-busy={save.isPending}>
      <SettingsCard title="settings.language.label">
        <PreferenceRow name="language" items={languages} {...preference(language)} />
      </SettingsCard>
      <SettingsCard title="settings.region.title">
        <PreferenceRow name="region.timeZone" items={zones} {...preference(timeZone)} />
        <PreferenceRow
          name="region.timeFormat"
          items={formats}
          {...preference(timeFormat)}
          detail={<TimePreview zone={zone} format={settings[timeFormat]} />}
        />
      </SettingsCard>
      {save.isError && settings[inAppEnabled] === 'off' && (
        <p role="alert" className="text-destructive">{t('settings.saveError')}</p>
      )}
    </div>
  );
}

import { Button } from '@astryxdesign/core/Button';
import { Selector, SelectorOption } from '@astryxdesign/core/Selector';
import type { SelectorOptionData } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { ClockIcon, GlobeAltIcon, LanguageIcon } from '@heroicons/react/24/outline';
import { definitions, language, timeFormat, timeZone } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../../app/settings';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';
import { systemTimeZone, timeZoneChoices, utcOffset, zoneLabels } from './time';
import { TimePreview } from './time-preview';
import { useClock } from './use-clock';

export function LanguagePanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  const now = useClock(60_000);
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
  const settings = query.data;
  const zone = settings[timeZone] === 'system' ? systemTimeZone() : settings[timeZone];
  const zoneOptions = timeZoneChoices(settings[timeZone]).map((value) => {
    const name = t(zoneLabels[value]);
    const label = value === 'system' || value === 'UTC'
      ? name
      : t('settings.region.timeZone.withOffset', { name, offset: utcOffset(value, now) });
    return { value, label };
  });
  function selectorProps(key: typeof language | typeof timeZone | typeof timeFormat) {
    return {
      isLabelHidden: true,
      size: 'sm',
      width: 'min(256px, 100cqi - 2 * var(--spacing-4))',
      value: settings[key],
      isDisabled: save.isPending,
      renderValue({ label, value }: SelectorOptionData) {
        return <Text display="block" color="inherit" textWrap="balance">{label ?? value}</Text>;
      },
      onChange(value: string) {
        if (value !== settings[key] && !save.isPending) {
          save.mutate({ key, value });
        }
      },
    } as const;
  }
  return (
    <VStack gap={5} aria-busy={save.isPending}>
      <SettingsCard title="settings.language.label">
        <SettingsRow
          title="settings.language.label"
          description="settings.language.description"
          icon={LanguageIcon}
          control={(
            <Selector
              {...selectorProps(language)}
              label={t('settings.language.label')}
              options={definitions[language].choices.map((value) => ({
                value,
                label: value === 'system'
                  ? t('common.system')
                  : t('settings.language.nativeName', { lng: value }),
              }))}
              renderOption={({ label, value }) => (
                <SelectorOption label={<span lang={value === 'system' ? undefined : value}>{label}</span>} />
              )}
            />
          )}
        />
      </SettingsCard>
      <SettingsCard title="settings.region.title">
        <SettingsRow
          title="settings.region.timeZone.label"
          description="settings.region.timeZone.description"
          icon={GlobeAltIcon}
          control={(
            <Selector
              {...selectorProps(timeZone)}
              label={t('settings.region.timeZone.label')}
              options={zoneOptions}
            />
          )}
        />
        <SettingsRow
          title="settings.region.timeFormat.label"
          description="settings.region.timeFormat.description"
          icon={ClockIcon}
          control={(
            <Selector
              {...selectorProps(timeFormat)}
              label={t('settings.region.timeFormat.label')}
              options={definitions[timeFormat].choices.map((value) => ({ value, label: value }))}
            />
          )}
          detail={<TimePreview zone={zone} format={settings[timeFormat]} />}
        />
      </SettingsCard>
    </VStack>
  );
}

import { Button } from '@astryxdesign/core/Button';
import { Selector, SelectorOption } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { LanguageIcon } from '@heroicons/react/24/outline';
import { definitions, language } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../../app/settings';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';

export function LanguagePanel() {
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
  const selected = query.data[language];
  return (
    <SettingsCard title="settings.language.label">
      <SettingsRow
        title="settings.language.label"
        description="settings.language.description"
        icon={LanguageIcon}
        control={(
          <Selector
            label={t('settings.language.label')}
            isLabelHidden
            size="sm"
            width={192}
            value={selected}
            isDisabled={save.isPending}
            options={definitions[language].choices.map((value) => ({
              value,
              label: value === 'system'
                ? t('common.system')
                : t('settings.language.nativeName', { lng: value }),
            }))}
            renderOption={({ label, value }) => (
              <SelectorOption label={<span lang={value === 'system' ? undefined : value}>{label}</span>} />
            )}
            onChange={(value) => {
              if (value !== selected && !save.isPending) {
                save.mutate({ key: language, value });
              }
            }}
          />
        )}
      />
    </SettingsCard>
  );
}

import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { Selector, SelectorOption } from '@astryxdesign/core/Selector';
import type { SelectorOptionData } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { CodeBracketIcon, DocumentTextIcon, PaintBrushIcon } from '@heroicons/react/24/outline';
import { colorTheme, interfaceFont, monospaceFont } from '@foundry/contracts';
import type { SettingKey } from '@foundry/contracts';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { client } from '../../../../app/client';
import { useSettings } from '../../../../app/settings';
import { fontFamily } from './font-family';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { ThemeChoiceCards } from './theme-choices';
import { useSaveSetting } from '../../shared/use-save-setting';

export function AppearancePanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  const fonts = useQuery({
    queryKey: ['fonts'],
    queryFn: () => client.settings.fonts(),
    retry: false,
  });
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
  function change(key: SettingKey, next: string) {
    if (!save.isPending && settings[key] !== next) {
      save.mutate({ key, value: next });
    }
  }
  const options = [
    { value: 'system', label: t('common.system') },
    ...(fonts.data ?? []).map((name) => ({ value: name, label: name })),
  ];
  function selector(key: typeof interfaceFont | typeof monospaceFont, label: string) {
    const selected = settings[key];
    const isAvailable = options.some((option) => option.value === selected);
    function renderFont(option: SelectorOptionData) {
      return (
        <SelectorOption
          label={<span style={{ fontFamily: fontFamily(key, option.value) }}>{option.label}</span>}
        />
      );
    }
    return (
      <Selector
        label={label}
        isLabelHidden
        size="sm"
        width={192}
        value={selected}
        renderOption={renderFont}
        renderValue={renderFont}
        isLoading={fonts.isPending}
        isDisabled={fonts.isPending}
        onChange={(next) => change(key, next)}
        options={isAvailable
          ? options
          : [...options, {
              value: selected,
              label: t('settings.appearance.unavailableFont', { name: selected }),
              disabled: true,
            }]}
      />
    );
  }
  return (
    <VStack gap={5} aria-busy={save.isPending}>
      <SettingsCard>
        <SettingsRow
          title="settings.appearance.theme.label"
          icon={PaintBrushIcon}
          description="settings.appearance.theme.description"
          detail={(
            <ThemeChoiceCards
              value={settings[colorTheme]}
              onChange={(next) => change(colorTheme, next)}
            />
          )}
        />
      </SettingsCard>
      {fonts.isError && (
        <VStack gap={2}>
          <Text role="alert">{t('settings.appearance.loadFontsError')}</Text>
          <Button label={t('common.retry')} isLoading={fonts.isFetching} onClick={() => void fonts.refetch()} />
        </VStack>
      )}
      <SettingsCard title="settings.appearance.typography">
        <SettingsRow
          title="settings.appearance.interfaceFont.label"
          icon={DocumentTextIcon}
          description="settings.appearance.interfaceFont.description"
          control={selector(interfaceFont, t('settings.appearance.interfaceFont.label'))}
          detail={(
            <Card padding={3} width="100%">
              <VStack gap={1}>
                <Text type="label">{t('settings.appearance.interfaceFont.sampleTitle')}</Text>
                <Text type="supporting" color="secondary">
                  {t('settings.appearance.interfaceFont.sampleBody')}
                </Text>
              </VStack>
            </Card>
          )}
        />
        <SettingsRow
          title="settings.appearance.monospaceFont.label"
          icon={CodeBracketIcon}
          description="settings.appearance.monospaceFont.description"
          control={selector(monospaceFont, t('settings.appearance.monospaceFont.label'))}
          detail={(
            <CodeBlock code="foundry ping --json" language="shell" hasLanguageLabel={false} width="100%" />
          )}
        />
      </SettingsCard>
    </VStack>
  );
}

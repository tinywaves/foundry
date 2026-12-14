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
import { client } from '../../../../app/client';
import { useSettings } from '../../../../app/settings';
import { fontFamily } from './font-family';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { ThemeChoiceCards } from './theme-choices';
import { useSaveSetting } from '../../shared/use-save-setting';

export function AppearancePanel() {
  const query = useSettings();
  const save = useSaveSetting();
  const fonts = useQuery({
    queryKey: ['fonts'],
    queryFn: () => client.settings.fonts(),
    retry: false,
  });
  if (query.isPending) {
    return <Text role="status">Loading settings…</Text>;
  }
  if (!query.data) {
    return (
      <VStack gap={2}>
        <Text role="alert">Could not load settings.</Text>
        <Button label="Retry" isLoading={query.isFetching} onClick={() => void query.refetch()} />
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
    { value: 'system', label: 'System' },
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
          : [...options, { value: selected, label: `${selected} (unavailable)`, disabled: true }]}
      />
    );
  }
  return (
    <VStack gap={5} aria-busy={save.isPending}>
      <SettingsCard>
        <SettingsRow
          title="Color theme"
          icon={PaintBrushIcon}
          description="Applies to all Foundry windows on this device."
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
          <Text role="alert">Could not load installed fonts.</Text>
          <Button label="Retry" isLoading={fonts.isFetching} onClick={() => void fonts.refetch()} />
        </VStack>
      )}
      <SettingsCard title="Typography">
        <SettingsRow
          title="Interface font"
          icon={DocumentTextIcon}
          description="Menus, labels, and message text."
          control={selector(interfaceFont, 'Interface font')}
          detail={(
            <Card padding={3} width="100%">
              <VStack gap={1}>
                <Text type="label">Check your connection</Text>
                <Text type="supporting" color="secondary">
                  Run the command below to see if the local Foundry server is running.
                </Text>
              </VStack>
            </Card>
          )}
        />
        <SettingsRow
          title="Monospace font"
          icon={CodeBracketIcon}
          description="Code and terminal output."
          control={selector(monospaceFont, 'Monospace font')}
          detail={(
            <CodeBlock code="foundry ping --json" language="shell" hasLanguageLabel={false} width="100%" />
          )}
        />
      </SettingsCard>
    </VStack>
  );
}

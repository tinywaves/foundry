import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { CodeBracketIcon, DocumentTextIcon, PaintBrushIcon } from '@heroicons/react/24/outline';
import { colorTheme, interfaceFont, monoFont, definitions } from '@foundry/contracts';
import type { SettingKey } from '@foundry/contracts';
import { SettingsCard, SettingsRow } from './rows';
import { ThemeChoiceCards } from './theme-choices';
import { useSettings, useSaveSetting } from './state';

const labels = {
  'system': 'System',
  'serif': 'Serif',
  'mono': 'Monospace',
  'jetbrains-mono': 'JetBrains Mono',
  'ibm-plex-mono': 'IBM Plex Mono',
};
export function AppearancePanel() {
  const { query, value } = useSettings();
  const save = useSaveSetting();
  if (query.isPending) {
    return <Text role="status">Loading settings…</Text>;
  }
  if (query.isError && !query.data) {
    return (
      <VStack gap={2}>
        <Text role="alert">Could not load settings.</Text>
        <Button label="Retry" isLoading={query.isFetching} onClick={() => void query.refetch()} />
      </VStack>
    );
  }
  function change(key: SettingKey, next: string) {
    if (value(key) !== next) {
      save.mutate({ key, value: next });
    }
  }
  function selector(key: typeof interfaceFont | typeof monoFont, label: string) {
    return (
      <Selector
        label={label}
        isLabelHidden
        size="sm"
        width={192}
        value={value(key)}
        isDisabled={save.isPending}
        onChange={(next) => change(key, next)}
        options={definitions[key].choices.map((option) => ({
          value: option,
          label: labels[option],
        }))}
      />
    );
  }
  return (
    <VStack gap={5}>
      <SettingsCard>
        <SettingsRow
          title="Color theme"
          icon={PaintBrushIcon}
          description="Applies to all Foundry windows on this device."
          detail={(
            <ThemeChoiceCards
              value={value(colorTheme)}
              isDisabled={save.isPending}
              onChange={(next) => change(colorTheme, next)}
            />
          )}
        />
      </SettingsCard>
      <SettingsCard title="Typography">
        <SettingsRow
          title="Interface font"
          icon={DocumentTextIcon}
          description="Menus, labels, and message text."
          control={selector(interfaceFont, 'Interface font')}
          detail={(
            <Card padding={3} width="100%">
              <VStack gap={1}>
                <Text type="label">Weekly digest</Text>
                <Text type="supporting" color="secondary">
                  Eight threads moved while you were away, and three are waiting on you.
                </Text>
              </VStack>
            </Card>
          )}
        />
        <SettingsRow
          title="Mono font"
          icon={CodeBracketIcon}
          description="Code and terminal output."
          control={selector(monoFont, 'Mono font')}
          detail={(
            <Card padding={3} width="100%">
              <Text type="code">foundry ping --json</Text>
            </Card>
          )}
        />
      </SettingsCard>
    </VStack>
  );
}

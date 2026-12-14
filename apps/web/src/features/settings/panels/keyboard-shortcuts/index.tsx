import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { VStack } from '@astryxdesign/core/VStack';
import { definitions, settingChange, toggleSidebarShortcut } from '@foundry/contracts';
import { normalizeHotkey, useFormatForDisplay, useHotkeyRecorder } from '@tanstack/react-hotkeys';
import { RotateCcwIcon } from 'lucide-react';
import { useSettings } from '../../../../app/settings';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';

const key = toggleSidebarShortcut;
const { defaultValue } = definitions[key];

export function ShortcutsPanel() {
  const query = useSettings();
  // A replacement can arrive before the clear request finishes.
  const save = useSaveSetting({ id: key });
  const formatForDisplay = useFormatForDisplay();
  const isClearing = save.isPending && 'value' in save.variables && save.variables.value === 'off';
  const isSaving = save.isPending && !isClearing;
  const value = isClearing ? 'off' : query.data?.[key];
  const { isRecording, startRecording, stopRecording } = useHotkeyRecorder({
    ignoreInputs: false,
    validate: (keys) => settingChange.safeParse({ key, value: keys.toLowerCase() }).success,
    onRecord: (keys) => change(keys.toLowerCase()),
    onClear: clear,
  });
  function change(next: string) {
    if (next === value || isSaving) {
      return;
    }
    save.mutate({ key, value: next });
  }
  function clear() {
    change('off');
    record();
  }
  function record() {
    if (isSaving) {
      return;
    }
    startRecording();
  }
  if (query.isPending) {
    return <Text role="status">Loading settings…</Text>;
  }
  if (!value) {
    return (
      <VStack gap={2}>
        <Text role="alert">Could not load settings.</Text>
        <Button label="Retry" isLoading={query.isFetching} onClick={() => void query.refetch()} />
      </VStack>
    );
  }
  const binding = value === 'off' ? '' : formatForDisplay(normalizeHotkey(value));
  return (
    <SettingsCard>
      <SettingsRow
        title="Toggle sidebar"
        description="Show or hide the sidebar."
        control={(
          <HStack gap={1} align="center">
            <TextInput
              label="Toggle sidebar shortcut"
              isLabelHidden
              size="sm"
              width={168}
              inputMode="none"
              hasSpellCheck={false}
              isDisabled={isSaving}
              hasClear={value !== 'off'}
              value={isRecording ? 'Press a shortcut…' : binding}
              placeholder="Unassigned"
              onFocus={record}
              onClick={record}
              onBlur={stopRecording}
              onKeyDown={(event) => {
                if (['Meta', 'Control', 'Enter'].includes(event.key)) {
                  record();
                }
              }}
              onChange={(next) => {
                if (next === '') {
                  clear();
                }
              }}
            />
            {value !== defaultValue && (
              <IconButton
                label="Reset to default"
                tooltip={`Reset to default (${formatForDisplay(normalizeHotkey(defaultValue))})`}
                icon={<Icon icon={RotateCcwIcon} size="sm" />}
                variant="ghost"
                size="sm"
                isDisabled={save.isPending}
                onClick={() => save.mutate({ key, reset: true })}
              />
            )}
          </HStack>
        )}
      />
    </SettingsCard>
  );
}

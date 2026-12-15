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
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../../app/settings';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';

const key = toggleSidebarShortcut;
const { defaultValue } = definitions[key];

export function ShortcutsPanel() {
  const { t } = useTranslation();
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
    return <Text role="status">{t('settings.loading')}</Text>;
  }
  if (!value) {
    return (
      <VStack gap={2}>
        <Text role="alert">{t('settings.loadError')}</Text>
        <Button label={t('common.retry')} isLoading={query.isFetching} onClick={() => void query.refetch()} />
      </VStack>
    );
  }
  const binding = value === 'off' ? '' : formatForDisplay(normalizeHotkey(value));
  return (
    <SettingsCard>
      <SettingsRow
        title="settings.shortcuts.toggleSidebar.label"
        description="settings.shortcuts.toggleSidebar.description"
        control={(
          <HStack gap={1} align="center">
            <TextInput
              label={t('settings.shortcuts.toggleSidebar.inputLabel')}
              isLabelHidden
              size="sm"
              width={168}
              inputMode="none"
              hasSpellCheck={false}
              isDisabled={isSaving}
              hasClear={value !== 'off'}
              value={isRecording ? t('settings.shortcuts.record') : binding}
              placeholder={t('settings.shortcuts.unassigned')}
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
                label={t('settings.shortcuts.reset')}
                tooltip={`${t('settings.shortcuts.reset')} (${formatForDisplay(normalizeHotkey(defaultValue))})`}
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

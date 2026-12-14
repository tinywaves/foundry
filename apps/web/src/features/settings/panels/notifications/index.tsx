import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Selector } from '@astryxdesign/core/Selector';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import {
  BellIcon,
  ClockIcon,
  ComputerDesktopIcon,
  EyeIcon,
  SpeakerWaveIcon,
  Squares2X2Icon,
  WindowIcon,
} from '@heroicons/react/24/outline';
import {
  definitions,
  desktopEnabled,
  desktopPreview,
  desktopSound,
  desktopWhen,
  inAppDuration,
  inAppEnabled,
  inAppPosition,
} from '@foundry/contracts';
import type { SettingKey } from '@foundry/contracts';
import { useSettings } from '../../../../app/settings';
import { useNotifications } from '../../../notifications/use-notifications';
import { prepareDesktopNotifications } from '../../../notifications/desktop';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';

const labels: Record<string, string> = {
  'top-left': 'Top left',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-right': 'Bottom right',
  '3': '3 seconds',
  '5': '5 seconds',
  '10': '10 seconds',
  'manual': 'Until dismissed',
  'always': 'Always',
  'unfocused': 'App is unfocused',
};

export function NotificationsPanel() {
  const query = useSettings();
  const save = useSaveSetting();
  const notifications = useNotifications();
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
  const isInAppOff = settings[inAppEnabled] === 'off';
  const isDesktopOff = settings[desktopEnabled] === 'off';
  function change(key: SettingKey, next: string) {
    if (save.isPending || settings[key] === next) {
      return;
    }
    const onSuccess = key === desktopEnabled && next === 'on'
      ? prepareDesktopNotifications()
      : undefined;
    save.mutate({ key, value: next }, { onSuccess });
  }
  function toggle(key: SettingKey, label: string, isDisabled = false) {
    return (
      <Switch
        label={label}
        isLabelHidden
        value={settings[key] === 'on'}
        isDisabled={isDisabled || save.isPending}
        onChange={(checked) => change(key, checked ? 'on' : 'off')}
      />
    );
  }
  function selector(
    key: typeof inAppPosition | typeof inAppDuration | typeof desktopWhen,
    label: string,
    isDisabled: boolean,
  ) {
    return (
      <Selector
        label={label}
        isLabelHidden
        size="sm"
        width={192}
        value={settings[key]}
        isDisabled={isDisabled || save.isPending}
        onChange={(next) => change(key, next)}
        options={definitions[key].choices.map((option) => ({
          value: option,
          label: labels[option],
        }))}
      />
    );
  }
  function channelControls(
    key: typeof inAppEnabled | typeof desktopEnabled,
    channel: string,
    send: () => void,
  ) {
    return (
      <HStack gap={3} align="center">
        {toggle(key, `Show ${channel} notifications`)}
        <Button
          label={`Send test ${channel} notification`}
          size="sm"
          variant="secondary"
          isDisabled={settings[key] === 'off' || save.isPending}
          onClick={send}
        >
          Send test
        </Button>
      </HStack>
    );
  }
  return (
    <VStack gap={5} aria-busy={save.isPending}>
      <SettingsCard title="In-app notifications">
        <SettingsRow
          title="Show notifications"
          description="Display notifications inside Foundry."
          icon={WindowIcon}
          control={channelControls(inAppEnabled, 'in-app', () => {
            notifications.inApp({ body: 'This is a test notification.', uniqueID: 'in-app-test' });
          })}
        />
        <SettingsRow
          title="Position"
          description="Choose which corner of the window shows notifications."
          icon={Squares2X2Icon}
          control={selector(inAppPosition, 'Position', isInAppOff)}
        />
        <SettingsRow
          title="Duration"
          description="Choose how long notifications stay on screen."
          icon={ClockIcon}
          control={selector(inAppDuration, 'Duration', isInAppOff)}
        />
      </SettingsCard>
      <SettingsCard title="Desktop notifications">
        <SettingsRow
          title="Show notifications"
          description="Display notifications through your operating system."
          icon={ComputerDesktopIcon}
          control={channelControls(desktopEnabled, 'desktop', () => {
            void notifications.testDesktop();
          })}
        />
        <SettingsRow
          title="Notify me when"
          description="Choose whether to receive notifications while using Foundry."
          icon={BellIcon}
          control={selector(desktopWhen, 'Notify me when', isDesktopOff)}
        />
        <SettingsRow
          title="Play sound"
          description="Play a sound when a desktop notification arrives."
          icon={SpeakerWaveIcon}
          control={toggle(desktopSound, 'Play sound', isDesktopOff)}
        />
        <SettingsRow
          title="Show message previews"
          description="Include the message title and text in desktop notifications."
          icon={EyeIcon}
          control={toggle(desktopPreview, 'Show message previews', isDesktopOff)}
        />
      </SettingsCard>
    </VStack>
  );
}

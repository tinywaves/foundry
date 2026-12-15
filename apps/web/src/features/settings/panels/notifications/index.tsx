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
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../../app/settings';
import { useNotifications } from '../../../notifications/use-notifications';
import { prepareDesktopNotifications } from '../../../notifications/desktop';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';

const labels = {
  'top-left': 'settings.notifications.position.topLeft',
  'top-right': 'settings.notifications.position.topRight',
  'bottom-left': 'settings.notifications.position.bottomLeft',
  'bottom-right': 'settings.notifications.position.bottomRight',
  'manual': 'settings.notifications.duration.manual',
  'always': 'settings.notifications.when.always',
  'unfocused': 'settings.notifications.when.unfocused',
} as const;

export function NotificationsPanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  const notifications = useNotifications();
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
  const isInAppOff = settings[inAppEnabled] === 'off';
  const isDesktopOff = settings[desktopEnabled] === 'off';
  function change(key: SettingKey, next: string) {
    if (save.isPending || settings[key] === next) {
      return;
    }
    const onSuccess = key === desktopEnabled && next === 'on'
      ? prepareDesktopNotifications(t('notifications.desktopEnabled'))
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
          label: option === '3' || option === '5' || option === '10'
            ? t('settings.notifications.duration.seconds', { count: Number(option) })
            : t(labels[option]),
        }))}
      />
    );
  }
  function channelControls(
    key: typeof inAppEnabled | typeof desktopEnabled,
    send: () => void,
  ) {
    const channel = key === inAppEnabled ? 'inApp' : 'desktop';
    return (
      <HStack gap={3} align="center">
        {toggle(key, t(`settings.notifications.${channel}.show`))}
        <Button
          label={t(`settings.notifications.${channel}.sendTest`)}
          size="sm"
          variant="secondary"
          isDisabled={settings[key] === 'off' || save.isPending}
          onClick={send}
        >
          {t('settings.notifications.sendTest')}
        </Button>
      </HStack>
    );
  }
  return (
    <VStack gap={5} aria-busy={save.isPending}>
      <SettingsCard title="settings.notifications.inApp.title">
        <SettingsRow
          title="settings.notifications.show"
          description="settings.notifications.inApp.description"
          icon={WindowIcon}
          control={channelControls(inAppEnabled, () => {
            notifications.inApp({ body: t('notifications.test'), uniqueID: 'in-app-test' });
          })}
        />
        <SettingsRow
          title="settings.notifications.position.label"
          description="settings.notifications.position.description"
          icon={Squares2X2Icon}
          control={selector(inAppPosition, t('settings.notifications.position.label'), isInAppOff)}
        />
        <SettingsRow
          title="settings.notifications.duration.label"
          description="settings.notifications.duration.description"
          icon={ClockIcon}
          control={selector(inAppDuration, t('settings.notifications.duration.label'), isInAppOff)}
        />
      </SettingsCard>
      <SettingsCard title="settings.notifications.desktop.title">
        <SettingsRow
          title="settings.notifications.show"
          description="settings.notifications.desktop.description"
          icon={ComputerDesktopIcon}
          control={channelControls(desktopEnabled, () => {
            void notifications.testDesktop();
          })}
        />
        <SettingsRow
          title="settings.notifications.when.label"
          description="settings.notifications.when.description"
          icon={BellIcon}
          control={selector(desktopWhen, t('settings.notifications.when.label'), isDesktopOff)}
        />
        <SettingsRow
          title="settings.notifications.sound.label"
          description="settings.notifications.sound.description"
          icon={SpeakerWaveIcon}
          control={toggle(desktopSound, t('settings.notifications.sound.label'), isDesktopOff)}
        />
        <SettingsRow
          title="settings.notifications.previews.label"
          description="settings.notifications.previews.description"
          icon={EyeIcon}
          control={toggle(desktopPreview, t('settings.notifications.previews.label'), isDesktopOff)}
        />
      </SettingsCard>
    </VStack>
  );
}

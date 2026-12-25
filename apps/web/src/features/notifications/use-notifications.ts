import { useToast } from '@astryxdesign/core/Toast';
import type { ToastOptions } from '@astryxdesign/core/Toast';
import {
  desktopEnabled,
  desktopPreview,
  desktopSound,
  desktopWhen,
  inAppDuration,
  inAppEnabled,
} from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { getSetting, hasLoadedSettings } from '#app/data/settings';
import { canNotifyDesktop, showDesktopNotification } from './desktop';
import type { DesktopMessage } from './desktop';

async function sendDesktop(message: DesktopMessage, isTest: boolean, t: TFunction) {
  function isAllowed() {
    return getSetting(desktopEnabled) === 'on'
      && (isTest || getSetting(desktopWhen) === 'always' || !document.hasFocus());
  }
  if (!isAllowed()) {
    return null;
  }
  // The user can change focus or preferences while the permission prompt is open.
  const hasPermission = await canNotifyDesktop();
  if (!hasPermission || !isAllowed()) {
    return null;
  }
  const shouldPreview = getSetting(desktopPreview) === 'on';
  return showDesktopNotification(
    shouldPreview ? message : { title: 'Foundry', body: t('notifications.private') },
    getSetting(desktopSound) !== 'on',
  );
}

export function useNotifications() {
  const { t } = useTranslation();
  const toast = useToast();
  function inApp(message: Omit<ToastOptions, 'autoHideDuration' | 'isAutoHide'>) {
    if (!hasLoadedSettings() || getSetting(inAppEnabled) !== 'on') {
      return;
    }
    const duration = getSetting(inAppDuration);
    return toast({
      ...message,
      isAutoHide: duration !== 'manual',
      autoHideDuration: duration === 'manual' ? undefined : Number(duration) * 1000,
    });
  }
  return {
    inApp,
    desktop: (message: DesktopMessage) => sendDesktop(message, false, t),
    testDesktop: () => sendDesktop(
      { title: 'Foundry', body: t('notifications.test') },
      true,
      t,
    ),
  };
}

import { createElement } from 'react';
import { toast } from 'sonner';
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

interface InAppMessage {
  body: string;
  id?: string;
  type?: 'error';
}

function sendInApp({ body, id, type }: InAppMessage) {
  if (!hasLoadedSettings() || getSetting(inAppEnabled) !== 'on') {
    return;
  }
  const duration = getSetting(inAppDuration);
  const options = { id, duration: duration === 'manual' ? Infinity : Number(duration) * 1000 };
  return type === 'error'
    ? toast.error(createElement('span', { role: 'alert' }, body), options)
    : toast(body, options);
}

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
  return {
    inApp: sendInApp,
    desktop: (message: DesktopMessage) => sendDesktop(message, false, t),
    testDesktop: () => sendDesktop(
      { title: 'Foundry', body: t('notifications.test') },
      true,
      t,
    ),
  };
}

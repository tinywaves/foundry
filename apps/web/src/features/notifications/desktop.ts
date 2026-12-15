export interface DesktopMessage {
  title: string;
  body?: string;
}

const permission: { pending?: Promise<NotificationPermission> } = {};

export async function canNotifyDesktop() {
  if (typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'default') {
    return Notification.permission === 'granted';
  }
  try {
    permission.pending ??= Notification.requestPermission();
    return await permission.pending === 'granted';
  } catch {
    return false;
  } finally {
    permission.pending = undefined;
  }
}

export function showDesktopNotification(message: DesktopMessage, isSilent: boolean) {
  try {
    const notification = new Notification(message.title, { body: message.body, silent: isSilent });
    notification.addEventListener('click', () => focus());
    return notification;
  } catch {
    return null;
  }
}

export function prepareDesktopNotifications(confirmation: string) {
  if ((globalThis as Window & typeof globalThis).foundryDesktop?.isMac) {
    // Electron can grant renderer permission before macOS sees the first notification.
    async function confirm() {
      if (await canNotifyDesktop()) {
        showDesktopNotification({ title: 'Foundry', body: confirmation }, true);
      }
    }
    return () => void confirm();
  }
  void canNotifyDesktop();
}

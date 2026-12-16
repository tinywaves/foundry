import { afterEach, expect, it, vi } from 'vitest';
import { renderHook } from 'vitest-browser-react';
import { I18nextProvider } from 'react-i18next';
import { QueryClientProvider } from '@tanstack/react-query';
import { desktopEnabled, desktopWhen, inAppDuration, inAppEnabled } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { client, queryClient } from '../../app/client';
import { createI18n } from '../../app/i18n/i18next';
import { settingsQuery } from '../../app/settings';
import { useNotifications } from './use-notifications';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@astryxdesign/core/Toast', () => ({ useToast: () => toast }));

afterEach(() => {
  toast.mockClear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  queryClient.clear();
});

async function setup() {
  const list = vi.spyOn(client.settings, 'list');
  async function load(settings: Setting[]) {
    list.mockResolvedValueOnce(settings);
    await queryClient.query({ ...settingsQuery, staleTime: 0 });
  }
  const show = vi.fn();
  const request = vi.fn().mockResolvedValue('granted');
  class TestNotification extends EventTarget {
    static permission = 'default';
    static requestPermission = request;
    constructor(title: string, options: NotificationOptions) {
      super();
      show(title, options);
    }
  }
  vi.stubGlobal('Notification', TestNotification);
  const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const i18n = createI18n('en');
  const { result } = await renderHook(useNotifications, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
      </QueryClientProvider>
    ),
  });
  return { ...result.current, load, show, request, hasFocus, TestNotification };
}

const enabled = { key: desktopEnabled, value: 'on', updatedAt: 1 } as const;

it('checks current preferences per call without routing between channels', async () => {
  const { load, inApp, desktop, show, request, hasFocus } = await setup();
  const message = { title: 'Foundry', body: 'Example' };
  inApp({ body: message.body });
  await load([]);
  await desktop(message);
  expect(toast).not.toHaveBeenCalled();
  await load([enabled]);
  await desktop(message);
  expect(request).not.toHaveBeenCalled();
  hasFocus.mockReturnValue(false);
  inApp({ body: message.body });
  expect(toast).toHaveBeenCalledWith({ body: message.body, isAutoHide: true, autoHideDuration: 3000 });
  expect(request).not.toHaveBeenCalled();
  await desktop(message);
  expect(request).toHaveBeenCalledOnce();
  expect(show).toHaveBeenCalledWith(message.title, { body: message.body, silent: true });
  hasFocus.mockReturnValue(true);
  await load([
    enabled,
    { key: inAppEnabled, value: 'off', updatedAt: 2 },
    { key: desktopWhen, value: 'always', updatedAt: 2 },
  ]);
  inApp({ body: message.body });
  await desktop(message);
  expect(show).toHaveBeenCalledTimes(2);
  expect(toast).toHaveBeenCalledOnce();
});

it('applies the current duration to error toasts', async () => {
  const { load, inApp } = await setup();
  const error = { type: 'error', body: 'Offline' } as const;
  await load([{ key: inAppDuration, value: '10', updatedAt: 1 }]);
  inApp(error);
  expect(toast).toHaveBeenLastCalledWith({ ...error, isAutoHide: true, autoHideDuration: 10_000 });
  await load([{ key: inAppDuration, value: 'manual', updatedAt: 2 }]);
  inApp(error);
  expect(toast).toHaveBeenLastCalledWith({ ...error, isAutoHide: false, autoHideDuration: undefined });
});

it('skips blocked or unsupported notifications and rechecks settings after permission', async () => {
  const { load, desktop, show, request, hasFocus, TestNotification } = await setup();
  hasFocus.mockReturnValue(false);
  await load([enabled]);
  const message = { title: 'Foundry' };
  const permission = Promise.withResolvers<NotificationPermission>();
  request.mockReturnValue(permission.promise);
  const pending = desktop(message);
  const another = desktop(message);
  expect(request).toHaveBeenCalledOnce();
  await load([]);
  permission.resolve('granted');
  await Promise.all([pending, another]);
  await load([enabled]);
  TestNotification.permission = 'denied';
  await desktop(message);
  vi.stubGlobal('Notification', undefined);
  await desktop(message);
  expect(request).toHaveBeenCalledOnce();
  expect(show).not.toHaveBeenCalled();
  expect(toast).not.toHaveBeenCalled();
});

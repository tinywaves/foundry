import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { desktopEnabled, desktopWhen, inAppEnabled, inAppPosition } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { client } from '#app/data/client';
import { minimumWindowWidth, mockSettings, mount } from '../../../test-utils';

const notificationsPath = '/settings/workspace/notifications';

it('shows a temporary preview in the default position', async () => {
  mockSettings();
  await mount(notificationsPath);
  await expect.element(page.getByRole('combobox', { name: 'Position' })).toHaveTextContent('Top center');
  await expect.element(page.getByRole('combobox', { name: 'Duration' })).toHaveTextContent('3 seconds');
  await page.getByRole('button', { name: 'Send test in-app notification' }).click();
  const toast = page.getByText('This is a test notification.', { exact: true });
  await expect.element(toast).toBeVisible();
  const viewport = page.getByRole('region', { name: /^Notifications / }).getByRole('list');
  await expect.element(viewport).toHaveAttribute('data-y-position', 'top');
  await expect.element(viewport).toHaveAttribute('data-x-position', 'center');
  await expect.element(toast).not.toBeInTheDocument();
});

it('keeps a saved corner and offers all six positions including bottom center', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: inAppPosition, value: 'top-right', updatedAt: 1 }]);
  const save = vi.spyOn(client.settings, 'set').mockResolvedValue({ key: inAppPosition, value: 'bottom-center', updatedAt: 2 });
  await mount(notificationsPath);
  const position = page.getByRole('combobox', { name: 'Position' });
  await expect.element(position).toHaveTextContent('Top right');
  expect(save).not.toHaveBeenCalled();
  await position.click();
  const bottom = page.getByRole('option', { name: 'Bottom center' });
  await expect.element(bottom).toBeVisible();
  expect(page.getByRole('option').elements().map((item) => item.textContent)).toEqual([
    'Top left',
    'Top center',
    'Top right',
    'Bottom left',
    'Bottom center',
    'Bottom right',
  ]);
  await bottom.click();
  await expect.element(position).toHaveTextContent('Bottom center');
  expect(save).toHaveBeenCalledExactlyOnceWith({ key: inAppPosition, value: 'bottom-center' });
});

it('retains preferences across toggles and lets the user dismiss a single repeated preview', async () => {
  mockSettings();
  await mount(notificationsPath);
  const inApp = page.getByRole('switch', { name: 'Show in-app notifications' });
  const position = page.getByRole('combobox', { name: 'Position' });
  const duration = page.getByRole('combobox', { name: 'Duration' });
  const test = page.getByRole('button', { name: 'Send test in-app notification' });
  const toast = page.getByText('This is a test notification.', { exact: true });
  await expect.element(inApp).toBeChecked();
  await position.click();
  await page.getByRole('option', { name: 'Bottom left' }).click();
  await expect.element(position).toHaveTextContent('Bottom left');
  await duration.click();
  await page.getByRole('option', { name: 'Until dismissed' }).click();
  await expect.element(duration).toHaveTextContent('Until dismissed');
  await inApp.click();
  await expect.element(position).toBeDisabled();
  await expect.element(duration).toBeDisabled();
  await expect.element(test).toBeDisabled();
  await inApp.click();
  await expect.element(test).toBeEnabled();
  await expect.element(duration).toHaveTextContent('Until dismissed');
  await test.click();
  await expect.element(toast).toBeVisible();
  await test.click();
  const region = page.getByRole('region', { name: /^Notifications / });
  const viewport = region.getByRole('list');
  await expect.element(viewport).toHaveAttribute('data-y-position', 'bottom');
  await expect.element(viewport).toHaveAttribute('data-x-position', 'left');
  await region.getByRole('button', { name: 'Close' }).click();
  await expect.element(toast).not.toBeInTheDocument();
  await expect.element(inApp).toBeVisible();
});

it('requests desktop permission on enable and honors sound and privacy in tests', async () => {
  const save = mockSettings();
  const request = vi.fn().mockResolvedValue('granted');
  const show = vi.fn();
  vi.stubGlobal('Notification', class extends EventTarget {
    static permission = 'default';
    static requestPermission = () => {
      this.permission = 'granted';
      return request();
    };

    constructor(title: string, options: NotificationOptions) {
      super();
      show(title, options);
    }
  });
  await mount(notificationsPath);
  const desktop = page.getByRole('switch', { name: 'Show desktop notifications' });
  const when = page.getByRole('combobox', { name: 'Notify me when' });
  const sound = page.getByRole('switch', { name: 'Play sound' });
  const preview = page.getByRole('switch', { name: 'Show message previews' });
  const test = page.getByRole('button', { name: 'Send test desktop notification' });
  await expect.element(desktop).not.toBeChecked();
  await expect.element(sound).not.toBeChecked();
  await expect.element(sound).toBeDisabled();
  await expect.element(when).toBeDisabled();
  await expect.element(preview).toBeDisabled();
  await expect.element(test).toBeDisabled();
  expect(request).not.toHaveBeenCalled();
  await desktop.click();
  await expect.element(test).toBeEnabled();
  expect(request).toHaveBeenCalledOnce();
  expect(show).not.toHaveBeenCalled();
  await expect.element(when).toHaveTextContent('App is unfocused');
  await when.click();
  await page.getByRole('option', { name: 'Always' }).click();
  expect(save).toHaveBeenLastCalledWith({ key: desktopWhen, value: 'always' });
  await test.click();
  expect(show).toHaveBeenLastCalledWith('Foundry', { silent: true, body: 'This is a test notification.' });
  await preview.click();
  await expect.element(preview).not.toBeChecked();
  await sound.click();
  await expect.element(sound).toBeChecked();
  await test.click();
  expect(request).toHaveBeenCalledOnce();
  expect(show).toHaveBeenLastCalledWith('Foundry', { silent: false, body: 'You have a new notification.' });
});

it('syncs both channels without requesting permission and keeps the controls usable at minimum width', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const requestPermission = vi.fn();
  vi.stubGlobal('Notification', { permission: 'default', requestPermission });
  await mount(notificationsPath);
  const desktop = page.getByRole('switch', { name: 'Show desktop notifications' });
  await expect.element(desktop).not.toBeChecked();
  list.mockResolvedValue([
    { key: desktopEnabled, value: 'on', updatedAt: 1 },
    { key: inAppPosition, value: 'top-left', updatedAt: 1 },
  ]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'settings.changed', key: desktopEnabled });
  await expect.element(desktop).toBeChecked();
  await expect.element(page.getByRole('combobox', { name: 'Position' })).toHaveTextContent('Top left');
  expect(requestPermission).not.toHaveBeenCalled();
  const panel = page.getByRole('region', { name: 'Notifications', exact: true }).element();
  expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
  const selects = panel.querySelectorAll('[role="combobox"]');
  expect([...selects].map((item) => getComputedStyle(item).width)).toEqual(['192px', '192px', '192px']);
});

it('shows inline save errors when in-app messages are disabled', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: inAppEnabled, value: 'off', updatedAt: 1 }]);
  const write = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'set').mockReturnValue(write.promise);
  await mount(notificationsPath);
  const inApp = page.getByRole('switch', { name: 'Show in-app notifications' });
  await expect.element(inApp).not.toBeChecked();
  inApp.element().focus();
  await userEvent.keyboard(' ');
  await expect.element(inApp).toBeDisabled();
  write.reject(new Error('Offline'));
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not save the setting. Please try again.');
  await expect.element(inApp).not.toBeChecked();
  await expect.element(inApp).toBeEnabled();
});

it('sends the silent macOS confirmation only after enabling desktop notifications succeeds', async () => {
  const write = Promise.withResolvers<Setting>();
  mockSettings().mockReturnValueOnce(write.promise);
  vi.stubGlobal('foundryDesktop', { isMac: true });
  const show = vi.fn();
  vi.stubGlobal('Notification', class extends EventTarget {
    static permission = 'granted';
    constructor(title: string, options: NotificationOptions) {
      super();
      show(title, options);
    }
  });
  await mount(notificationsPath);
  const desktop = page.getByRole('switch', { name: 'Show desktop notifications' });
  await desktop.click();
  await expect.element(desktop).toBeDisabled();
  expect(show).not.toHaveBeenCalled();
  write.resolve({ key: desktopEnabled, value: 'on', updatedAt: 1 });
  await expect.element(desktop).toBeChecked();
  expect(show).toHaveBeenCalledExactlyOnceWith('Foundry', {
    body: 'Desktop notifications enabled.',
    silent: true,
  });
});

it('retries loading notifications and keeps desktop off when saving fails', async () => {
  const read = Promise.withResolvers<Setting[]>();
  vi.spyOn(client.settings, 'list').mockReturnValueOnce(read.promise).mockResolvedValue([]);
  vi.spyOn(client.settings, 'set').mockRejectedValue(new Error('Offline'));
  vi.stubGlobal('foundryDesktop', { isMac: true });
  const show = vi.fn();
  vi.stubGlobal('Notification', Object.assign(show, { permission: 'granted' }));
  await mount(notificationsPath);
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.reject(new Error('Offline'));
  await page.getByRole('button', { name: 'Retry' }).click();
  const desktop = page.getByRole('switch', { name: 'Show desktop notifications' });
  await desktop.click();
  await expect.element(page.getByText('Could not save the setting. Please try again.')).toBeVisible();
  await expect.element(desktop).not.toBeChecked();
  expect(show).not.toHaveBeenCalled();
});

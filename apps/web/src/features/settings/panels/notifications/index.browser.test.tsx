import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { Setting } from '@foundry/contracts';
import { client } from '../../../../app/client';
import { mockSettings, mount } from '../../test-utils';

const notificationsPath = '/settings/workspace/notifications';

it('shows an independent in-app preview and retains preferences when disabled', async () => {
  mockSettings();
  await mount(notificationsPath);
  const inApp = page.getByRole('switch', { name: 'Show in-app notifications' });
  const position = page.getByRole('combobox', { name: 'Position' });
  const duration = page.getByRole('combobox', { name: 'Duration' });
  const test = page.getByRole('button', { name: 'Send test in-app notification' });
  await expect.element(inApp).toBeChecked();
  await expect.element(position).toHaveTextContent('Top right');
  await expect.element(duration).toHaveTextContent('3 seconds');
  await test.click();
  const toast = page.getByText('This is a test notification.', { exact: true }).first();
  await expect.element(toast).toBeVisible();
  await expect.element(toast).not.toBeInTheDocument();
  await position.click();
  await page.getByRole('option', { name: 'Bottom left' }).click();
  await expect.element(position).toHaveTextContent('Bottom left');
  await duration.click();
  await page.getByRole('option', { name: 'Until dismissed' }).click();
  await expect.element(duration).toHaveTextContent('Until dismissed');
  await inApp.click();
  await expect.element(position).toBeDisabled();
  await expect.element(test).toBeDisabled();
  await inApp.click();
  await expect.element(test).toBeEnabled();
  await expect.element(duration).toHaveTextContent('Until dismissed');
  await test.click();
  await expect.element(toast).toBeVisible();
});

it('requests desktop permission on enable and honors sound and privacy in tests', async () => {
  mockSettings();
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
  const sound = page.getByRole('switch', { name: 'Play sound' });
  const preview = page.getByRole('switch', { name: 'Show message previews' });
  const test = page.getByRole('button', { name: 'Send test desktop notification' });
  await expect.element(desktop).not.toBeChecked();
  await expect.element(sound).not.toBeChecked();
  await expect.element(sound).toBeDisabled();
  await expect.element(test).toBeDisabled();
  expect(request).not.toHaveBeenCalled();
  await desktop.click();
  await expect.element(test).toBeEnabled();
  expect(request).toHaveBeenCalledOnce();
  expect(show).not.toHaveBeenCalled();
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

it('retries loading notifications and keeps desktop off when saving fails', async () => {
  const read = Promise.withResolvers<Setting[]>();
  vi.spyOn(client.settings, 'list').mockReturnValueOnce(read.promise).mockResolvedValue([]);
  vi.spyOn(client.settings, 'set').mockRejectedValue(new Error('Offline'));
  vi.stubGlobal('foundryDesktop', { isMac: true, setTheme: vi.fn() });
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

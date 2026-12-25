import { inAppEnabled, systemProxy } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { client } from '#app/data/client';
import { minimumWindowWidth, mockSettings, mount } from '../../../test-utils';

const path = '/settings/workspace/advanced';
const toggle = page.getByRole('switch', { name: 'Use system proxy' });

it.each([1280, minimumWindowWidth])('opens Network and toggles the system proxy at %ipx', async (width) => {
  await page.viewport(width, 800);
  const save = mockSettings();
  const router = await mount('/settings/workspace/language');
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await nav.getByRole('button', { name: 'Advanced' }).click();
  await expect.element(page.getByText('Network', { exact: true })).toBeVisible();
  expect(router.state.location.pathname).toBe(path);
  await expect.element(toggle).not.toBeChecked();
  const panel = page.getByRole('region', { name: 'Advanced', exact: true }).element();
  expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
  expect(toggle.element().getBoundingClientRect().right).toBeLessThan(panel.getBoundingClientRect().right);
  await toggle.hover();
  await toggle.click();
  await expect.element(toggle).toBeChecked();
  expect(save).toHaveBeenCalledExactlyOnceWith({ key: systemProxy, value: 'on' });
  await expect.element(toggle).toHaveFocus();
  await userEvent.keyboard(' ');
  await expect.element(toggle).not.toBeChecked();
  expect(save).toHaveBeenLastCalledWith({ key: systemProxy, value: 'off' });
  await router.navigate(-1);
  await expect.element(page.getByRole('combobox', { name: 'Time zone' })).toBeVisible();
  await expect.element(toggle).not.toBeInTheDocument();
});

it('retries loading, receives live changes and keeps the saved value on write failure', async () => {
  const read = Promise.withResolvers<Setting[]>();
  const write = Promise.withResolvers<Setting>();
  const list = vi.spyOn(client.settings, 'list').mockReturnValueOnce(read.promise).mockResolvedValue([]);
  vi.spyOn(client.settings, 'set').mockReturnValue(write.promise);
  await mount(path);
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.reject(new Error('Offline'));
  await expect.element(page.getByText('Could not load settings.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(toggle).not.toBeChecked();
  list.mockResolvedValue([{ key: systemProxy, value: 'on', updatedAt: 1 }]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'settings.changed', key: systemProxy });
  await expect.element(toggle).toBeChecked();
  await toggle.click();
  await expect.element(toggle).toBeDisabled();
  write.reject(new Error('Offline'));
  await expect.element(page.getByText('Could not save the setting. Please try again.')).toBeVisible();
  await expect.element(toggle).toBeEnabled();
  await expect.element(toggle).toBeChecked();
});

it('shows an inline error when notifications are off and allows retrying the change', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: inAppEnabled, value: 'off', updatedAt: 1 }]);
  const save = vi.spyOn(client.settings, 'set')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ key: systemProxy, value: 'on', updatedAt: 2 });
  await mount(path);
  await toggle.click();
  const alert = page.getByRole('alert');
  await expect.element(alert).toHaveTextContent('Could not save the setting. Please try again.');
  await expect.element(toggle).not.toBeChecked();
  await toggle.click();
  await expect.element(toggle).toBeChecked();
  await expect.element(alert).not.toBeInTheDocument();
  expect(save).toHaveBeenCalledTimes(2);
});

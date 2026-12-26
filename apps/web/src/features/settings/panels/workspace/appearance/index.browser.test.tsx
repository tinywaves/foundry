import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Setting } from '@foundry/contracts';
import { colorTheme } from '@foundry/contracts';
import { client } from '#app/data/client';
import { minimumWindowWidth, mockSettings, mount } from '../../../test-utils';

const appearance = '/settings/workspace/appearance';

function themeSelect() {
  return page.getByRole('combobox', { name: 'Color theme' });
}

async function chooseTheme(name: string) {
  await themeSelect().click();
  await page.getByRole('option', { name, exact: true }).click();
}

it.each([1280, minimumWindowWidth])('aligns the theme menu with the title and description at %ipx', async (width) => {
  await page.viewport(width, 720);
  mockSettings();
  await mount(appearance);
  await expect.element(themeSelect()).toHaveTextContent('System');
  expect(page.getByRole('combobox').all()).toHaveLength(3);
  await expect.element(page.getByRole('radiogroup')).not.toBeInTheDocument();
  const select = themeSelect().element().getBoundingClientRect();
  const title = page.getByText('Color theme', { exact: true }).element().getBoundingClientRect();
  const description = page.getByText('Applies to all Foundry windows on this device.').element().getBoundingClientRect();
  expect(title.left).toBe(description.left);
  expect(description.right).toBeLessThan(select.left);
  expect(select.top + select.height / 2).toBeCloseTo((title.top + description.bottom) / 2, 0);
  await chooseTheme('Dark');
  await expect.element(themeSelect()).toHaveTextContent('Dark');
});

it('changes the theme with the keyboard and keeps a fixed choice across navigation', async () => {
  const save = mockSettings();
  const router = await mount(appearance);
  const select = themeSelect();
  async function highlightDark() {
    const list = page.getByRole('listbox');
    await expect.element(list).toBeVisible();
    // The menu can appear a frame before keyboard focus moves off the trigger.
    await expect.element(list.getByRole('option', { name: 'System' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(list.getByRole('option', { name: 'Dark' })).toHaveFocus();
  }

  await expect.element(select).toHaveTextContent('System');
  await select.click();
  await highlightDark();
  await userEvent.keyboard('{Escape}');
  await expect.element(select).toHaveFocus();
  await expect.element(select).toHaveTextContent('System');
  expect(save).not.toHaveBeenCalled();
  await userEvent.keyboard('{Enter}');
  await highlightDark();
  await userEvent.keyboard('{Enter}');
  await expect.element(select).toHaveTextContent('Dark');
  await expect.element(select).toHaveFocus();
  await expect.element(document.documentElement).toHaveClass('dark');
  await expect.poll(() => save.mock.calls.length).toBe(1);
  expect(save).toHaveBeenCalledWith({ key: colorTheme, value: 'dark' });
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await expect.element(document.documentElement).toHaveClass('dark');
  await router.navigate(appearance);
  await expect.element(select).toHaveTextContent('Dark');
});

it('previews a pending write, restores the saved theme on failure and allows retry', async () => {
  const read = Promise.withResolvers<Setting[]>();
  const write = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'list').mockReturnValue(read.promise);
  const save = vi.spyOn(client.settings, 'set').mockReturnValueOnce(write.promise);
  await mount(appearance);
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.resolve([{ key: colorTheme, value: 'light', updatedAt: 1 }]);
  await chooseTheme('Dark');
  await expect.element(themeSelect()).toHaveTextContent('Dark');
  await expect.element(document.documentElement).toHaveClass('dark');
  await expect.element(page.getByRole('combobox', { name: 'Interface font' })).toBeEnabled();
  await expect.element(page.getByRole('combobox', { name: 'Monospace font' })).toBeEnabled();
  await chooseTheme('Dark');
  expect(save).toHaveBeenCalledTimes(1);
  write.reject(new Error('Offline'));
  const error = page.getByRole('region', { name: /^Notifications / }).getByRole('alert');
  await expect.element(error).toHaveTextContent('Could not save the setting. Please try again.');
  await expect.element(themeSelect()).toHaveTextContent('Light');
  await expect.element(document.documentElement).toHaveClass('light');
  save.mockResolvedValue({ key: colorTheme, value: 'dark', updatedAt: 2 });
  await chooseTheme('Dark');
  await expect.element(page.getByRole('region', { name: 'Appearance' }).getByRole('alert')).not.toBeInTheDocument();
  await expect.element(themeSelect()).toHaveTextContent('Dark');
  expect(save).toHaveBeenCalledTimes(2);
});

it('refreshes the saved theme on reconnect without repeating a failed write notification', async () => {
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  vi.spyOn(client.settings, 'set').mockRejectedValueOnce(new Error('Offline'));
  await mount(appearance);
  await chooseTheme('Dark');
  const notifications = page.getByRole('region', { name: /^Notifications / });
  await expect.element(notifications.getByRole('alert')).toBeVisible();
  await notifications.getByRole('button', { name: 'Close' }).click();
  const error = page.getByRole('alert');
  await expect.element(error).not.toBeInTheDocument();

  list.mockResolvedValue([{ key: colorTheme, value: 'dark', updatedAt: 1 }]);
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  refresh();
  await expect.element(themeSelect()).toHaveTextContent('Dark');
  await expect.element(error).not.toBeInTheDocument();
  list.mockResolvedValue([]);
  refresh();
  await expect.element(themeSelect()).toHaveTextContent('System');
  await expect.element(error).not.toBeInTheDocument();
});

it('serializes rapid changes and keeps the latest preview until it is saved', async () => {
  const first = Promise.withResolvers<Setting>();
  const second = Promise.withResolvers<Setting>();
  const save = mockSettings().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  await mount(appearance);
  await chooseTheme('Light');
  await chooseTheme('Dark');
  await expect.element(document.documentElement).toHaveClass('dark');
  expect(save).toHaveBeenCalledTimes(1);
  first.resolve({ key: colorTheme, value: 'light', updatedAt: 1 });
  await expect.poll(() => save.mock.calls.length).toBe(2);
  await expect.element(document.documentElement).toHaveClass('dark');
  second.resolve({ key: colorTheme, value: 'dark', updatedAt: 2 });
  await expect.element(themeSelect()).toHaveAttribute('aria-busy', 'false');
  await expect.element(themeSelect()).toHaveTextContent('Dark');
  expect(save).toHaveBeenLastCalledWith({ key: colorTheme, value: 'dark' });
});

it('retries initial loading and follows settings events from other windows', async () => {
  const list = vi.spyOn(client.settings, 'list').mockRejectedValueOnce(new Error('Offline')).mockResolvedValue([]);
  await mount(appearance);
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not load settings.');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(themeSelect()).toHaveTextContent('System');
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  for (const [mode, label] of [['dark', 'Dark'], ['light', 'Light']] as const) {
    list.mockResolvedValue([{ key: colorTheme, value: mode, updatedAt: 1 }]);
    refresh({ type: 'settings.changed', key: colorTheme });
    await expect.element(document.documentElement).toHaveClass(mode);
    await expect.element(themeSelect()).toHaveTextContent(label);
  }
});

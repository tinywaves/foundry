import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Setting } from '@foundry/contracts';
import { toggleSidebarShortcut } from '@foundry/contracts';
import { detectPlatform } from '@tanstack/react-hotkeys';
import { client } from '../../../../app/client';
import { minimumWindowWidth, mockSettings, mount } from '../../test-utils';

const shortcutsPath = '/settings/workspace/shortcuts';
const mod = detectPlatform() === 'mac' ? 'Meta' : 'Control';
const defaultLabel = mod === 'Meta' ? '⌘ B' : 'Ctrl+B';
const toggle = `{${mod}>}b{/${mod}}`;
const custom = `{${mod}>}{Shift>}k{/Shift}{/${mod}}`;

it('toggles the sidebar and records a replacement without firing it inside settings', async () => {
  await page.viewport(1280, 850);
  const save = mockSettings();
  const router = await mount('/');
  const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
  const expand = page.getByRole('button', { name: 'Expand sidebar' });
  await expect.element(collapse).toBeVisible();
  await userEvent.keyboard(toggle);
  await expect.element(expand).toBeVisible();
  await userEvent.keyboard(toggle);
  await expect.element(collapse).toBeVisible();
  await router.navigate(shortcutsPath);
  const field = page.getByRole('textbox', { name: 'Toggle sidebar shortcut' });
  const reset = page.getByRole('button', { name: 'Reset to default' });
  await expect.element(field).toHaveValue(defaultLabel);
  await expect.element(reset).not.toBeInTheDocument();
  await field.click();
  await userEvent.keyboard('{Escape}');
  await expect.element(field).toHaveValue(defaultLabel);
  await field.click();
  await page.getByRole('combobox', { name: 'Search settings' }).click();
  await expect.element(field).toHaveValue(defaultLabel);
  expect(save).not.toHaveBeenCalled();
  await field.click();
  await userEvent.keyboard('b');
  await expect.element(field).toHaveValue('Press a shortcut…');
  await expect.element(page.getByRole('dialog').getByRole('alert')).not.toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
  await userEvent.keyboard(custom);
  await expect.element(reset).toBeVisible();
  await expect.poll(() => save.mock.calls.length).toBe(1);
  expect(save).toHaveBeenCalledWith({ key: toggleSidebarShortcut, value: 'mod+shift+k' });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await expect.element(collapse).toBeVisible();
  await userEvent.keyboard(toggle);
  await expect.element(collapse).toBeVisible();
  await userEvent.keyboard(custom);
  await expect.element(expand).toBeVisible();
});

it('clears the shortcut and offers reset only while the binding differs from the default', async () => {
  await page.viewport(1280, 850);
  const save = mockSettings();
  const reset = vi.spyOn(client.settings, 'reset').mockResolvedValue({
    key: toggleSidebarShortcut,
    value: 'mod+b',
    updatedAt: null,
  });
  const router = await mount(shortcutsPath);
  const field = page.getByRole('textbox', { name: 'Toggle sidebar shortcut' });
  const clear = page.getByRole('button', { name: 'Clear Toggle sidebar shortcut' });
  const restore = page.getByRole('button', { name: 'Reset to default' });
  await clear.click();
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveValue('Press a shortcut…');
  await expect.element(clear).not.toBeInTheDocument();
  await expect.element(restore).toBeVisible();
  expect(save).toHaveBeenCalledWith({ key: toggleSidebarShortcut, value: 'off' });
  await userEvent.keyboard(custom);
  await expect.element(clear).toBeVisible();
  await field.click();
  await userEvent.keyboard('{Backspace}');
  await expect.element(field).toHaveValue('Press a shortcut…');
  await userEvent.keyboard('{Escape}');
  await expect.element(field).toHaveValue('');
  await expect.element(field).toHaveAttribute('placeholder', 'Unassigned');
  await router.navigate('/');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await userEvent.keyboard(toggle);
  await expect.element(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
  await router.navigate(shortcutsPath);
  await restore.click();
  await expect.element(field).toHaveValue(defaultLabel);
  await expect.element(restore).not.toBeInTheDocument();
  expect(reset).toHaveBeenCalledWith(toggleSidebarShortcut);
  await router.navigate('/');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await userEvent.keyboard(toggle);
  await expect.element(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
});

it('records a replacement immediately even while clearing the previous shortcut', async () => {
  const save = mockSettings();
  const clearing = Promise.withResolvers<Setting>();
  save.mockReturnValueOnce(clearing.promise);
  await mount(shortcutsPath);
  const field = page.getByRole('textbox', { name: 'Toggle sidebar shortcut' });
  await field.click();
  await page.getByRole('button', { name: 'Clear Toggle sidebar shortcut' }).click();
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveValue('Press a shortcut…');
  await userEvent.keyboard(custom);
  expect(save).toHaveBeenCalledTimes(1);
  clearing.resolve({ key: toggleSidebarShortcut, value: 'off', updatedAt: 1 });
  await expect.poll(() => save.mock.calls.length).toBe(2);
  expect(save).toHaveBeenLastCalledWith({ key: toggleSidebarShortcut, value: 'mod+shift+k' });
  await expect.element(field).toBeEnabled();
  await field.click();
  await userEvent.keyboard('{Delete}');
  await page.getByRole('combobox', { name: 'Search settings' }).click();
  await expect.element(field).toHaveValue('');
  await expect.element(field).toHaveAttribute('placeholder', 'Unassigned');
});

it('keeps shortcut edits retryable when loading or saving fails', async () => {
  const read = Promise.withResolvers<Setting[]>();
  const write = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'list').mockReturnValueOnce(read.promise).mockResolvedValue([]);
  vi.spyOn(client.settings, 'set').mockReturnValueOnce(write.promise);
  await mount(shortcutsPath);
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.reject(new Error('Offline'));
  await page.getByRole('button', { name: 'Retry' }).click();
  const field = page.getByRole('textbox', { name: 'Toggle sidebar shortcut' });
  await field.click();
  await userEvent.keyboard(custom);
  await expect.element(field).toBeDisabled();
  write.reject(new Error('Offline'));
  await expect.element(page.getByText('Could not save the setting. Please try again.')).toBeVisible();
  await expect.element(field).toBeEnabled();
  await expect.element(field).toHaveValue(defaultLabel);
});

it('ignores the sidebar shortcut while the window is too small', async () => {
  await page.viewport(minimumWindowWidth - 1, 750);
  mockSettings();
  await mount('/');
  await expect.element(page.getByRole('heading', { name: 'Window too narrow' })).toBeVisible();
  await userEvent.keyboard(toggle);
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await page.viewport(minimumWindowWidth, 750);
  await expect.element(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
});

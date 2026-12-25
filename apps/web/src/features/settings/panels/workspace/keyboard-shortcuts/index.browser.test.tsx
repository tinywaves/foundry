import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import type { Setting } from '@foundry/contracts';
import { inAppEnabled, toggleSidebarShortcut } from '@foundry/contracts';
import { detectPlatform } from '@tanstack/react-hotkeys';
import { client } from '#app/data/client';
import { minimumWindowWidth, mockSettings, mount } from '../../../test-utils';

const shortcutsPath = '/settings/workspace/shortcuts';
const mod = detectPlatform() === 'mac' ? 'Meta' : 'Control';
const defaultLabel = mod === 'Meta' ? '⌘ B' : 'Ctrl+B';
const toggle = `{${mod}>}b{/${mod}}`;
const custom = `{${mod}>}{Shift>}k{/Shift}{/${mod}}`;

it('yields the macOS Settings shortcut to a custom sidebar binding and restores it on live changes', async () => {
  const setSettingsShortcutEnabled = vi.fn();
  vi.stubGlobal('foundryDesktop', { isMac: true, setSettingsShortcutEnabled });
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([
    { key: toggleSidebarShortcut, value: 'mod+,', updatedAt: 1 },
  ]);
  await mount('/');
  await expect.poll(() => setSettingsShortcutEnabled.mock.lastCall).toEqual([false]);
  await userEvent.keyboard(`{${mod}>},{/${mod}}`);
  await expect.element(page.getByRole('button', { name: 'Show sidebar' })).toBeVisible();

  list.mockResolvedValue([{ key: toggleSidebarShortcut, value: 'off', updatedAt: 2 }]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'settings.changed', key: toggleSidebarShortcut });
  await expect.poll(() => setSettingsShortcutEnabled.mock.lastCall).toEqual([true]);
});

it('toggles the sidebar and records a replacement without firing it inside settings', async () => {
  await page.viewport(1280, 850);
  const save = mockSettings();
  const router = await mount('/');
  const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
  const edge = page.getByRole('button', { name: 'Show sidebar' });
  await expect.element(collapse).toBeVisible();
  await userEvent.keyboard(toggle);
  await expect.element(edge).toBeVisible();
  await userEvent.keyboard(toggle);
  await expect.element(collapse).toBeVisible();
  await router.navigate(shortcutsPath);
  const field = page.getByRole('button', { name: 'Toggle sidebar shortcut' });
  const reset = page.getByRole('button', { name: 'Reset to default' });
  await expect.element(field).toHaveAccessibleDescription(defaultLabel);
  const keycaps = () => [...field.element().querySelectorAll('[data-slot="kbd"]')].map((item) => item.textContent);
  expect(keycaps()).toEqual([mod === 'Meta' ? '⌘' : 'Ctrl', 'B']);
  await expect.element(reset).not.toBeInTheDocument();
  await field.click();
  await userEvent.keyboard('{Escape}');
  await expect.element(field).toHaveAccessibleDescription(defaultLabel);
  await field.click();
  await userEvent.keyboard('{Tab}');
  await expect.element(field).toHaveAccessibleDescription(defaultLabel);
  expect(save).not.toHaveBeenCalled();
  await field.click();
  await userEvent.keyboard('b');
  await expect.element(field).toHaveTextContent('Press a shortcut…');
  await expect.element(page.getByRole('dialog').getByRole('alert')).not.toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
  await userEvent.keyboard(custom);
  await expect.element(reset).toBeVisible();
  expect(keycaps()).toEqual(mod === 'Meta' ? ['⇧', '⌘', 'K'] : ['Ctrl', 'Shift', 'K']);
  await expect.poll(() => save.mock.calls.length).toBe(1);
  expect(save).toHaveBeenCalledWith({ key: toggleSidebarShortcut, value: 'mod+shift+k' });
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await expect.element(collapse).toBeVisible();
  await userEvent.keyboard(toggle);
  await expect.element(collapse).toBeVisible();
  await userEvent.keyboard(custom);
  await expect.element(edge).toBeVisible();
});

it('starts recording on keyboard focus and reflects external changes after Escape', async () => {
  await page.viewport(minimumWindowWidth, 650);
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  await mount(shortcutsPath);
  const item = page.getByRole('button', { name: 'Keyboard shortcuts' });
  await expect.element(item).toHaveAttribute('aria-current', 'page');
  const field = page.getByRole('button', { name: 'Toggle sidebar shortcut' });
  await expect.element(field).toHaveAccessibleDescription(defaultLabel);
  page.getByRole('button', { name: 'Clear shortcut' }).element().focus();
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveTextContent('Press a shortcut…');
  await userEvent.keyboard('{Escape}');
  await expect.element(field).toHaveAccessibleDescription(defaultLabel);
  list.mockResolvedValue([
    { key: toggleSidebarShortcut, value: 'mod+alt+shift+k', updatedAt: 1 },
  ]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'settings.changed', key: toggleSidebarShortcut });
  await expect.element(field.getByText('K', { exact: true })).toBeVisible();
  const group = field.element().querySelector('[data-slot="kbd-group"]')!;
  expect(group.children).toHaveLength(4);
  expect(group.getBoundingClientRect().right).toBeLessThanOrEqual(field.element().getBoundingClientRect().right);
  const clear = page.getByRole('button', { name: 'Clear shortcut' }).element();
  expect(clear.getBoundingClientRect().left).toBeGreaterThan(group.getBoundingClientRect().right);
  const reset = page.getByRole('button', { name: 'Reset to default' }).element();
  const { top, height } = group.getBoundingClientRect();
  for (const action of [clear, reset]) {
    expect(action.getBoundingClientRect()).toMatchObject({ top, height });
    expect(getComputedStyle(action).backgroundClip).toBe('border-box');
  }
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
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
  const field = page.getByRole('button', { name: 'Toggle sidebar shortcut' });
  const clear = page.getByRole('button', { name: 'Clear shortcut' });
  const restore = page.getByRole('button', { name: 'Reset to default' });
  await clear.click();
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveTextContent('Press a shortcut…');
  await expect.element(clear).not.toBeInTheDocument();
  await expect.element(restore).toBeVisible();
  expect(save).toHaveBeenCalledWith({ key: toggleSidebarShortcut, value: 'off' });
  await userEvent.keyboard(custom);
  await expect.element(clear).toBeVisible();
  await field.click();
  await userEvent.keyboard('{Backspace}');
  await expect.element(field).toHaveTextContent('Press a shortcut…');
  await userEvent.keyboard('{Escape}');
  await expect.element(field).toHaveTextContent('Unassigned');
  await expect.element(field).toHaveAccessibleDescription('Unassigned');
  await router.navigate('/');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await userEvent.keyboard(toggle);
  await expect.element(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
  await router.navigate(shortcutsPath);
  await restore.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent(`Reset to default (${defaultLabel})`);
  await restore.click();
  await expect.element(field).toHaveAccessibleDescription(defaultLabel);
  await expect.element(restore).not.toBeInTheDocument();
  expect(reset).toHaveBeenCalledWith(toggleSidebarShortcut);
  await router.navigate('/');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await userEvent.keyboard(toggle);
  await expect.element(page.getByRole('button', { name: 'Show sidebar' })).toBeVisible();
});

it('records a replacement immediately even while clearing the previous shortcut', async () => {
  const save = mockSettings();
  const clearing = Promise.withResolvers<Setting>();
  save.mockReturnValueOnce(clearing.promise);
  await mount(shortcutsPath);
  const field = page.getByRole('button', { name: 'Toggle sidebar shortcut' });
  await field.click();
  await page.getByRole('button', { name: 'Clear shortcut' }).click();
  await expect.element(field).toHaveFocus();
  await expect.element(field).toHaveTextContent('Press a shortcut…');
  await userEvent.keyboard(custom);
  expect(save).toHaveBeenCalledTimes(1);
  clearing.resolve({ key: toggleSidebarShortcut, value: 'off', updatedAt: 1 });
  await expect.poll(() => save.mock.calls.length).toBe(2);
  expect(save).toHaveBeenLastCalledWith({ key: toggleSidebarShortcut, value: 'mod+shift+k' });
  await expect.element(field).toBeEnabled();
  await field.click();
  await userEvent.keyboard('{Delete}');
  await userEvent.keyboard('{Tab}');
  await expect.element(field).toHaveTextContent('Unassigned');
  await expect.element(field).toHaveAccessibleDescription('Unassigned');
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
  const field = page.getByRole('button', { name: 'Toggle sidebar shortcut' });
  await field.click();
  await userEvent.keyboard(custom);
  await expect.element(field).toBeDisabled();
  write.reject(new Error('Offline'));
  await expect.element(page.getByText('Could not save the setting. Please try again.')).toBeVisible();
  await expect.element(field).toBeEnabled();
  await expect.element(field).toHaveAccessibleDescription(defaultLabel);
});

it('keeps the previous keycaps and shows inline errors when in-app messages are off', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: inAppEnabled, value: 'off', updatedAt: 1 }]);
  vi.spyOn(client.settings, 'set').mockRejectedValue(new Error('Offline'));
  await mount(shortcutsPath);
  const shortcut = page.getByRole('button', { name: 'Toggle sidebar shortcut' });
  await shortcut.click();
  await userEvent.keyboard(custom);
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not save the setting. Please try again.');
  await expect.element(shortcut).toHaveAccessibleDescription(defaultLabel);
  await expect.element(shortcut).toBeEnabled();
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

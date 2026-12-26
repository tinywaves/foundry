import { betaUpdates, inAppEnabled } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { client } from '#app/data/client';
import type { DesktopUpdates, UpdateState } from '../../../../updates/use-updates';
import { minimumWindowWidth, mockSettings, mount } from '../../../test-utils';

const advanced = '/settings/workspace/advanced';
const target = { version: '12.0.0-beta.16', size: 100_000_000 };
const heading = page.getByRole('heading', { name: 'Software updates', exact: true });
const beta = page.getByRole('switch', { name: 'Include beta releases in update checks' });
const panel = page.getByRole('region', { name: 'Advanced' });
const sidebar = page.getByRole('navigation', { name: 'Side navigation' });

function desktop() {
  const subscribe = vi.fn<DesktopUpdates['subscribe']>().mockReturnValue(vi.fn());
  const updates = {
    subscribe,
    configure: vi.fn(),
    install: vi.fn(),
    cancel: vi.fn(),
    openNotes: vi.fn(),
  } satisfies DesktopUpdates;
  vi.stubGlobal('foundryDesktop', { isMac: true, updates });
  return {
    updates,
    publish: (state: UpdateState) => subscribe.mock.lastCall![0](state),
  };
}

it('keeps browser-only clients free of desktop update controls', async () => {
  mockSettings();
  await mount(advanced);
  await expect.element(panel.getByText('Network')).toBeVisible();
  await expect.element(beta).not.toBeInTheDocument();
  await expect.element(heading).not.toBeInTheDocument();
});

it.each([minimumWindowWidth, 1280])('keeps only the beta preference in Software updates at %ipx', async (width) => {
  await page.viewport(width, 600);
  const { updates, publish } = desktop();
  mockSettings();
  const router = await mount(advanced);
  await expect.element(heading).toBeVisible();
  await expect.element(beta).toBeEnabled();
  await expect.element(beta).not.toBeChecked();
  expect(updates.configure).toHaveBeenCalledExactlyOnceWith(false, false);
  const row = beta.element().closest('[role="listitem"]')!;
  expect(row.parentElement?.querySelectorAll('[role="listitem"]')).toHaveLength(1);
  expect(row.textContent).toContain('When enabled, Foundry checks for both stable and beta releases.');
  await expect.element(panel.getByRole('switch', { name: 'Use system proxy' })).toBeVisible();
  publish({ status: 'available', ...target, canInstall: true });
  await expect.element(beta).toBeEnabled();
  await expect.element(panel.getByRole('button', { name: /Check|Download|Install|Retry|What’s new/ })).not.toBeInTheDocument();
  publish({ status: 'updating', ...target, received: 56_000_000, canCancel: true });
  await expect.element(beta).toBeDisabled();
  await expect.element(panel.getByRole('progressbar')).not.toBeInTheDocument();
  expect(panel.element().textContent).not.toContain(target.version);
  publish({ status: 'idle' });
  await expect.element(beta).toBeEnabled();
  expect(updates.install).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe(advanced);
  expect(panel.element().scrollWidth).toBeLessThanOrEqual(panel.element().clientWidth);
});

it.each(['on', 'off'])('reports beta save failures only through in-app notifications (%s) and allows retry', async (value) => {
  const { updates } = desktop();
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([
    { key: betaUpdates, value: 'off', updatedAt: 1 },
    { key: inAppEnabled, value, updatedAt: 1 },
  ]);
  const write = Promise.withResolvers<Setting>();
  const save = vi
    .spyOn(client.settings, 'set')
    .mockReturnValueOnce(write.promise)
    .mockResolvedValueOnce({ key: betaUpdates, value: 'on', updatedAt: 2 });
  await mount(advanced);
  await expect.element(beta).not.toBeChecked();
  expect(updates.configure).toHaveBeenCalledExactlyOnceWith(false, false);
  await beta.click();
  await expect.element(beta).toBeDisabled();
  write.reject(new Error('Offline'));
  await expect.element(beta).toBeEnabled();
  await expect.element(beta).not.toBeChecked();
  const message = 'Could not save the setting. Please try again.';
  await expect.element(panel.getByText(message)).not.toBeInTheDocument();
  if (value === 'on') {
    await expect.element(page.getByText(message)).toBeVisible();
  } else {
    await expect.element(page.getByText(message)).not.toBeInTheDocument();
  }
  await userEvent.keyboard(' ');
  await expect.element(beta).toBeChecked();
  expect(save).toHaveBeenLastCalledWith({ key: betaUpdates, value: 'on' });
  await expect.poll(() => updates.configure.mock.lastCall).toEqual([true, false]);
  list.mockResolvedValue([{ key: betaUpdates, value: 'off', updatedAt: 3 }]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'settings.changed', key: betaUpdates });
  await expect.element(beta).not.toBeChecked();
  await expect.poll(() => updates.configure.mock.lastCall).toEqual([false, false]);
});

it('uses the sidebar download icon for manual installations without opening settings', async () => {
  const { updates, publish } = desktop();
  mockSettings();
  const router = await mount('/library/sites');
  publish({ status: 'available', ...target, canInstall: false });
  const download = sidebar.getByRole('button', { name: 'Download v12.0.0-beta.16 and show in folder' });
  await download.hover();
  await sidebar.getByRole('link', { name: /What’s new/ }).click();
  expect(updates.openNotes).toHaveBeenCalledExactlyOnceWith(target.version);
  expect(updates.install).not.toHaveBeenCalled();
  await download.click();
  expect(updates.install).toHaveBeenCalledExactlyOnceWith(target.version);
  publish({ status: 'updating', ...target, received: 56_000_000, canCancel: true });
  await expect.element(sidebar.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '56');
  await sidebar.getByRole('button', { name: 'Cancel' }).click();
  expect(updates.cancel).toHaveBeenCalledOnce();
  expect(router.state.location.pathname).toBe('/library/sites');
  await expect.element(panel).not.toBeInTheDocument();
});

it('links to the selected release on hover or focus and reserves the icon for update and cancel', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const { updates, publish } = desktop();
  mockSettings();
  await mount('/library/sites');
  const install = sidebar.getByRole('button', { name: 'Update to v12.0.0-beta.16 and restart' });
  const notes = sidebar.getByRole('link', { name: /What’s new.*v12/ });
  publish({ status: 'idle' });
  await expect.element(install).not.toBeInTheDocument();
  publish({ status: 'available', ...target, canInstall: true });
  await expect.element(install).toBeVisible();
  await install.hover();
  await expect.element(notes).toHaveAttribute('href', 'https://github.com/tinywaves/foundry/releases/tag/v12.0.0-beta.16');
  await notes.click();
  expect(updates.openNotes).toHaveBeenCalledOnce();
  expect(updates.install).not.toHaveBeenCalled();
  await userEvent.keyboard('{Escape}');
  await expect.element(notes).not.toBeInTheDocument();
  await expect.element(install).toHaveFocus();
  await userEvent.keyboard('{Tab}{Shift>}{Tab}{/Shift}');
  await expect.element(notes).toBeVisible();
  await userEvent.keyboard('{Tab}');
  await expect.element(notes).toHaveFocus();
  await userEvent.keyboard('{Escape}{Enter}');
  expect(updates.install).toHaveBeenCalledExactlyOnceWith(target.version);
  publish({ status: 'updating', ...target, received: 32_000_000, canCancel: true });
  await expect.element(notes).not.toBeInTheDocument();
  await sidebar.getByRole('button', { name: 'Cancel' }).click();
  expect(updates.cancel).toHaveBeenCalledOnce();
  publish({ status: 'available', ...target, canInstall: true });
  await install.click();
  publish({ status: 'updating', ...target, canCancel: true, received: target.size });
  const cancel = sidebar.getByRole('button', { name: 'Cancel' });
  await cancel.hover();
  await expect.element(cancel).toBeEnabled();
  await expect.element(sidebar.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  publish({ status: 'updating', ...target, canCancel: false, received: target.size });
  await expect.element(sidebar.getByRole('button', { name: 'Updating Foundry' })).toBeDisabled();
  await expect.element(sidebar.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  await expect.element(notes).not.toBeInTheDocument();
  publish({ status: 'available', ...target, canInstall: true });
  await expect.element(install).toBeEnabled();
  await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  await install.click();
  expect(updates.install).toHaveBeenCalledTimes(3);
});

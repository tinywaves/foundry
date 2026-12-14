import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import '../../app/fonts.css';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import type { Setting } from '@foundry/contracts';
import { definitions, colorTheme, settingKey, interfaceFont, monospaceFont } from '@foundry/contracts';
import { App } from '../../app/app';
import { client, queryClient } from '../../app/client';

const appearance = '/settings/workspace/appearance';

async function mount(path = appearance) {
  const router = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [path] });
  vi.spyOn(client, 'subscribe').mockReturnValue(vi.fn());
  await render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

beforeEach(() => {
  vi.spyOn(client.settings, 'fonts').mockResolvedValue(['Example Sans', 'Example Mono']);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  queryClient.clear();
});

function mockSettings() {
  const settings = settingKey.options.map((key) => ({ key, value: definitions[key].defaultValue, updatedAt: null }));
  vi
    .spyOn(client.settings, 'list')
    .mockImplementation(() => Promise.resolve(structuredClone(settings)));
  const save = vi.spyOn(client.settings, 'set').mockImplementation((change) => {
    const item = { ...change, updatedAt: Date.now() };
    Object.assign(settings.find(({ key }) => key === item.key)!, item);
    return Promise.resolve(item);
  });
  return save;
}

it('navigates by URL and applies persisted values to the dialog', async () => {
  const setTheme = vi.fn();
  vi.stubGlobal('foundryDesktop', { setTheme });
  const save = mockSettings();
  const router = await mount('/settings');
  await expect.element(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
  expect(router.state.location.pathname).toBe(appearance);
  expect(setTheme).toHaveBeenLastCalledWith(expect.stringMatching(/^(light|dark)$/), true);
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await expect.element(page.getByText('In-app notifications', { exact: true })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/notifications');
  await router.navigate(-1);
  await page.getByText('Dark', { exact: true }).click();
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeChecked();
  expect(document.head.querySelector('link[rel="icon"][type="image/png"]')?.getAttribute('href'))
    .toBe('/favicon-dark.png');
  expect(setTheme).toHaveBeenLastCalledWith('dark', false);
  expect(save).toHaveBeenCalledWith({ key: colorTheme, value: 'dark' });
  const body = page.getByText('Check your connection');
  const code = page.getByRole('code');
  await expect.element(code).toHaveTextContent('foundry ping --json');
  await expect.element(page.getByRole('button', { name: 'Copy code' })).toBeVisible();
  expect(getComputedStyle(body.element()).fontFamily).toContain('system-ui');
  expect(getComputedStyle(code.element()).fontFamily).toContain('ui-monospace');
  await page.getByRole('combobox', { name: 'Interface font' }).click();
  const systemLabel = page.getByRole('option', { name: 'System' }).getByText('System');
  const sansLabel = page.getByRole('option', { name: 'Example Sans' }).getByText('Example Sans');
  await expect.element(systemLabel).toBeVisible();
  expect(getComputedStyle(systemLabel.element()).fontFamily).toContain('system-ui');
  expect(getComputedStyle(sansLabel.element()).fontFamily).toContain('Example Sans');
  await page.getByRole('option', { name: 'Example Mono' }).click();
  await expect.poll(() => getComputedStyle(body.element()).fontFamily).toContain('Example Mono');
  expect(save).toHaveBeenCalledWith({ key: interfaceFont, value: 'Example Mono' });
  expect(getComputedStyle(code.element()).fontFamily).toContain('ui-monospace');
  await page.getByRole('combobox', { name: 'Monospace font' }).click();
  await expect.element(systemLabel).toBeVisible();
  expect(getComputedStyle(systemLabel.element()).fontFamily).toContain('ui-monospace');
  expect(getComputedStyle(sansLabel.element()).fontFamily).toContain('Example Sans');
  await page.getByRole('option', { name: 'Example Sans' }).click();
  await expect.poll(() => getComputedStyle(code.element()).fontFamily).toContain('Example Sans');
  expect(save).toHaveBeenCalledWith({ key: monospaceFont, value: 'Example Sans' });
  const selected = page.getByRole('combobox', { name: 'Monospace font' }).getByText('Example Sans');
  expect(getComputedStyle(selected.element()).fontFamily).toContain('Example Sans');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(router.state.location.pathname).toBe('/');
});

it('allows a failed settings request to be retried', async () => {
  vi
    .spyOn(client.settings, 'list')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue([]);
  await mount();
  await expect.element(page.getByText('Could not load settings.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(page.getByRole('combobox', { name: 'Interface font' })).toBeVisible();
});

it('keeps the last saved choice when a pending write fails', async () => {
  const read = Promise.withResolvers<Setting[]>();
  const write = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'list').mockReturnValue(read.promise);
  const save = vi.spyOn(client.settings, 'set').mockReturnValue(write.promise);
  await mount();
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.resolve([{ key: colorTheme, value: 'light', updatedAt: 1 }]);
  await page.getByText('Dark', { exact: true }).click();
  await expect.poll(() => save.mock.calls.length).toBe(1);
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeEnabled();
  await expect.element(page.getByRole('combobox', { name: 'Interface font' })).toBeEnabled();
  await expect.element(page.getByRole('combobox', { name: 'Monospace font' })).toBeEnabled();
  await page.getByText('Dark', { exact: true }).click();
  expect(save).toHaveBeenCalledTimes(1);
  write.reject(new Error('Offline'));
  await expect
    .element(page.getByText('Could not save the setting. Please try again.'))
    .toBeVisible();
  await expect.element(page.getByRole('checkbox', { name: 'Light' })).toBeChecked();
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeEnabled();
  expect(document.head.querySelector('link[rel="icon"][type="image/png"]')?.getAttribute('href'))
    .toBe('/favicon-light.png');
});

it('keeps System available when font discovery fails or returns no fonts', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const fonts = Promise.withResolvers<string[]>();
  vi.spyOn(client.settings, 'fonts').mockReturnValueOnce(fonts.promise).mockResolvedValue([]);
  await mount();
  const selector = page.getByRole('combobox', { name: 'Interface font' });
  await expect.element(selector).toBeDisabled();
  fonts.reject(new Error('Discovery failed'));
  await expect.element(page.getByText('Could not load installed fonts.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  await selector.click();
  await expect.element(page.getByRole('option', { name: 'System' })).toBeVisible();
  expect(page.getByRole('option').all()).toHaveLength(1);
});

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

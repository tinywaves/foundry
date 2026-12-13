import '@astryxdesign/theme-neutral/fonts.css';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@astryxdesign/theme-neutral/theme.css';
import '../../app/fonts.css';
import { afterEach, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import type { Setting } from '@foundry/contracts';
import { colorTheme, settingKey, monoFont } from '@foundry/contracts';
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

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  queryClient.clear();
});

it('navigates by URL and applies persisted values to the dialog', async () => {
  const setTheme = vi.fn();
  vi.stubGlobal('foundryDesktop', { setTheme });
  const settings = settingKey.options.map((key) => ({ key, value: 'system', updatedAt: null }));
  vi
    .spyOn(client.settings, 'list')
    .mockImplementation(() => Promise.resolve(structuredClone(settings)));
  const save = vi.spyOn(client.settings, 'set').mockImplementation((change) => {
    const item = { ...change, updatedAt: Date.now() };
    Object.assign(settings.find(({ key }) => key === item.key)!, item);
    return Promise.resolve(item);
  });
  const router = await mount('/settings');
  await expect.element(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
  expect(router.state.location.pathname).toBe(appearance);
  expect(setTheme).toHaveBeenLastCalledWith(expect.stringMatching(/^(light|dark)$/), true);
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await expect.element(page.getByText('No settings available yet.')).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/notifications');
  await router.navigate(-1);
  await page.getByText('Dark', { exact: true }).click();
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeChecked();
  expect(document.head.querySelector('link[rel="icon"][type="image/png"]')?.getAttribute('href'))
    .toBe('/favicon-dark.png');
  expect(setTheme).toHaveBeenLastCalledWith('dark', false);
  expect(save).toHaveBeenCalledWith({ key: colorTheme, value: 'dark' });
  await page.getByRole('combobox', { name: 'Mono font' }).click();
  await page.getByRole('option', { name: 'JetBrains Mono' }).click();
  const code = page.getByText('foundry ping --json');
  await expect.poll(() => getComputedStyle(code.element()).fontFamily).toContain('JetBrains Mono');
  expect(save).toHaveBeenCalledWith({ key: monoFont, value: 'jetbrains-mono' });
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
  vi.spyOn(client.settings, 'set').mockReturnValue(write.promise);
  await mount();
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.resolve([{ key: colorTheme, value: 'light', updatedAt: 1 }]);
  await page.getByText('Dark', { exact: true }).click();
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeDisabled();
  write.reject(new Error('Offline'));
  await expect
    .element(page.getByText('Could not save the setting. Please try again.'))
    .toBeVisible();
  await expect.element(page.getByRole('checkbox', { name: 'Light' })).toBeChecked();
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeEnabled();
  expect(document.head.querySelector('link[rel="icon"][type="image/png"]')?.getAttribute('href'))
    .toBe('/favicon-light.png');
});

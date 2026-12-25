import { language } from '@foundry/contracts';
import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { client } from '#app/data/client';
import { resources } from '#app/i18n/locales';
import { minimumWindowWidth, mockSettings, mount } from '../../features/settings/test-utils';

const message = page.getByRole('heading', { name: 'Window too narrow' });

it('shows only the localized size notice until the window reaches the minimum width', async () => {
  await page.viewport(320, 700);
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const providers = vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const router = await mount('/agents/providers');
  await expect.element(message).toBeVisible();
  expect(getComputedStyle(message.element()).fontFamily).toContain('system-ui');
  await expect.element(page.getByRole('main')).toHaveTextContent('Window too narrow');
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  await page.viewport(minimumWindowWidth - 1, 600);
  list.mockResolvedValue([{ key: language, value: 'zh-Hans', updatedAt: 1 }]);
  vi.mocked(client.subscribe).mock.calls[0][0]();
  const zh = resources['zh-Hans'].translation;
  const localized = page.getByRole('heading', { name: zh.shell.windowTooSmall });
  await expect.element(localized).toBeVisible();
  await expect.element(page.getByRole('navigation')).not.toBeInTheDocument();
  expect(providers).not.toHaveBeenCalled();
  expect(router.state.location.pathname).toBe('/agents/providers');
  await page.viewport(minimumWindowWidth, 600);
  await expect.element(page.getByRole('button', { name: zh.providers.add })).toBeVisible();
  await expect.element(localized).not.toBeInTheDocument();
  expect(providers).toHaveBeenCalledOnce();
});

it('hides open dialogs when shrinking and restores the draft when the window grows', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const router = await mount('/agents/providers');
  await page.getByRole('button', { name: 'Add provider' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add provider' });
  const name = dialog.getByRole('textbox', { name: /^Name/ });
  await name.fill('Draft');
  await page.viewport(minimumWindowWidth - 1, 600);
  await expect.element(message).toBeVisible();
  await expect.element(dialog).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/agents/providers');
  await page.viewport(minimumWindowWidth, 600);
  await expect.element(name).toBeVisible();
  await expect.element(name).toHaveValue('Draft');
});

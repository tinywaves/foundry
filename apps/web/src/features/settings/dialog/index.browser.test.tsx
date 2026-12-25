import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { language } from '@foundry/contracts';
import { client } from '#app/data/client';
import { resources } from '#app/i18n/locales';
import { minimumWindowWidth, mockSettings, mount } from '../test-utils';

it.each([
  [minimumWindowWidth, 600, 880, 520],
  [1280, 800, 960, 640],
])('opens the grouped settings dialog without a breadcrumb at %i by %i', async (width, height, dialogWidth, dialogHeight) => {
  await page.viewport(width, height);
  const save = mockSettings();
  const fonts = vi.spyOn(client.settings, 'fonts');
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const router = await mount('/settings');
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect.element(dialog).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/appearance');
  expect(dialog.element().querySelector('[data-slot="breadcrumb"], header')).toBeNull();
  await expect.element(dialog.getByRole('button', { name: 'Close', exact: true })).not.toBeInTheDocument();
  const navigation = dialog.getByRole('navigation', { name: 'Settings sections' });
  await expect.element(navigation.getByRole('heading', { name: 'Workspace' })).toBeVisible();
  await expect.element(navigation.getByRole('heading').nth(1)).toHaveTextContent('Features');
  expect(navigation.getByRole('button').all()).toHaveLength(6);
  await expect.element(navigation.getByRole('button').nth(5)).toHaveTextContent('Library');
  expect(navigation.element().querySelector('input')).toBeNull();
  await expect.element(navigation.getByRole('button', { name: 'Navigation', exact: true })).not.toBeInTheDocument();
  await expect.element(navigation.getByRole('button').nth(2)).toHaveTextContent('Keyboard shortcuts');
  await expect.element(navigation.getByRole('button').nth(3)).toHaveTextContent('Language & region');
  expect(navigation.getByRole('button', { name: 'Language & region' }).all()).toHaveLength(1);
  await expect.element(navigation.getByRole('button').nth(4)).toHaveTextContent('Advanced');
  expect(navigation.getByRole('button', { name: 'Advanced', exact: true }).all()).toHaveLength(1);
  const appearance = navigation.getByRole('button', { name: 'Appearance' });
  await expect.element(navigation.getByRole('button').first()).toHaveTextContent('Appearance');
  await expect.element(appearance).toHaveAttribute('aria-current', 'page');
  await expect.element(dialog).toHaveFocus();
  expect(appearance.element().matches(':focus-visible')).toBe(false);
  await userEvent.keyboard('{Tab}');
  await expect.element(appearance).toHaveFocus();
  expect(appearance.element().matches(':focus-visible')).toBe(true);
  const choices = dialog.getByRole('combobox', { name: 'Color theme' });
  await expect.element(choices).toBeVisible();
  const library = navigation.getByRole('button', { name: 'Library', exact: true });
  await library.click();
  expect(router.state.location.pathname).toBe('/settings/features/library');
  await expect.element(dialog.getByRole('combobox', { name: 'Use model' })).toBeVisible();
  await expect.element(choices).not.toBeInTheDocument();
  await expect.element(library).toHaveAttribute('aria-current', 'page');
  await expect.element(appearance).not.toHaveAttribute('aria-current');
  await appearance.click();
  await expect.element(appearance).toHaveAttribute('aria-current', 'page');
  await expect.element(choices).toBeVisible();
  expect(navigation.element().querySelectorAll('[aria-current]')).toHaveLength(1);
  expect(router.state.location.pathname).toBe('/settings/workspace/appearance');
  expect(save).not.toHaveBeenCalled();
  expect(fonts).toHaveBeenCalled();
  expect(dialog.element().clientWidth).toBe(dialogWidth);
  expect(dialog.element().clientHeight).toBe(dialogHeight);
  expect(navigation.element().clientWidth).toBe(208);
  for (const label of navigation.element().querySelectorAll(':scope button span')) {
    expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
  }
  const bounds = dialog.element().getBoundingClientRect();
  expect(bounds.top).toBeGreaterThanOrEqual(40);
  expect(bounds.bottom).toBeLessThanOrEqual(height - 40);
  expect(dialog.element().scrollWidth).toBeLessThanOrEqual(dialog.element().clientWidth);
});

it('opens Notifications from Workspace and returns to Appearance on back', async () => {
  mockSettings();
  const router = await mount('/settings/workspace/appearance');
  const navigation = page.getByRole('navigation', { name: 'Settings sections' });
  const notifications = navigation.getByRole('button', { name: 'Notifications', exact: true });
  await expect.element(navigation.getByRole('button').nth(1)).toHaveTextContent('Notifications');
  await notifications.click();
  expect(router.state.location.pathname).toBe('/settings/workspace/notifications');
  await expect.element(notifications).toHaveAttribute('aria-current', 'page');
  await expect.element(page.getByRole('heading', { name: 'In-app', exact: true })).toBeVisible();
  await expect.element(page.getByRole('heading', { name: 'Desktop', exact: true })).toBeVisible();
  await router.navigate(-1);
  await expect.element(page.getByRole('combobox', { name: 'Color theme' })).toBeVisible();
  await expect.element(notifications).not.toHaveAttribute('aria-current');
});

it('opens Advanced directly at its existing Workspace URL', async () => {
  mockSettings();
  const path = '/settings/workspace/advanced';
  const router = await mount(path);
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect.element(dialog).toBeVisible();
  expect(router.state.location.pathname).toBe(path);
  await expect.element(dialog.getByRole('button', { name: 'Advanced' })).toHaveAttribute('aria-current', 'page');
  await expect.element(dialog.getByRole('switch', { name: 'Use system proxy' })).toBeVisible();
});

it('redirects a known panel under the wrong group to Appearance', async () => {
  mockSettings();
  const router = await mount('/settings/workspace/library');
  const appearance = page.getByRole('button', { name: 'Appearance' });
  await expect.element(appearance).toHaveAttribute('aria-current', 'page');
  expect(router.state.location.pathname).toBe('/settings/workspace/appearance');
});

it('opens Appearance from a deep link and restores the link on back', async () => {
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const router = await mount('/settings/features/library?source=link#model');
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect.element(dialog).toBeVisible();
  const appearance = dialog.getByRole('button', { name: 'Appearance' });
  await expect.element(appearance).not.toHaveAttribute('aria-current');
  await expect.element(dialog).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  await expect.element(appearance).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(appearance).toHaveAttribute('aria-current', 'page');
  await expect.element(appearance).toHaveFocus();
  expect(router.state.location.pathname).toBe('/settings/workspace/appearance');
  await appearance.click();
  await router.navigate(-1);
  await expect.element(appearance).not.toHaveAttribute('aria-current');
  await expect.element(dialog.getByRole('button', { name: 'Library', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect.element(dialog.getByRole('combobox', { name: 'Use model' })).toBeVisible();
  expect(router.state.location).toMatchObject({
    pathname: '/settings/features/library',
    search: '?source=link',
    hash: '#model',
  });
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/');
});

it.each(['zh-Hans', 'zh-Hant', 'ja', 'ko'] as const)('localizes Workspace panels in %s', async (locale) => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: language, value: locale, updatedAt: 1 }]);
  const { settings } = resources[locale].translation;
  await mount('/settings/workspace/appearance');
  const navigation = page.getByRole('navigation', { name: settings.sections });
  await expect.element(navigation.getByRole('heading', { name: settings.workspace })).toBeVisible();
  await expect.element(navigation.getByRole('button', { name: settings.appearance.title })).toHaveAttribute('aria-current', 'page');
  const select = page.getByRole('combobox', { name: settings.appearance.theme.label });
  await expect.element(select).toHaveTextContent(resources[locale].translation.common.system);
  await expect.element(page.getByRole('heading', { name: settings.appearance.typography })).toBeVisible();
  await expect.element(page.getByText(settings.appearance.interfaceFont.sampleTitle)).toBeVisible();
  await expect.element(page.getByText(settings.appearance.interfaceFont.sampleBody)).toBeVisible();
  await expect.element(page.getByRole('button', { name: settings.appearance.monospaceFont.copy })).toBeInTheDocument();
  await select.click();
  await expect.element(page.getByRole('option', { name: settings.appearance.theme.dark })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await navigation.getByRole('button', { name: settings.notifications.title }).click();
  await expect.element(page.getByRole('heading', { name: settings.notifications.inApp.title })).toBeVisible();
  await expect.element(page.getByRole('heading', { name: settings.notifications.desktop.title })).toBeVisible();
  await expect.element(page.getByRole('combobox', { name: settings.notifications.position.label }))
    .toHaveTextContent(settings.notifications.position.topCenter);
  const shortcuts = navigation.getByRole('button', { name: settings.shortcuts.title });
  await shortcuts.click();
  await expect.element(shortcuts).toHaveAttribute('aria-current', 'page');
  await expect.element(page.getByRole('button', { name: settings.shortcuts.toggleSidebar.inputLabel })).toBeVisible();
  await expect.element(page.getByRole('button', { name: settings.shortcuts.clear })).toBeVisible();
  const advanced = navigation.getByRole('button', { name: settings.advanced.title, exact: true });
  await advanced.click();
  await expect.element(advanced).toHaveAttribute('aria-current', 'page');
  await expect.element(page.getByRole('heading', { name: settings.advanced.network })).toBeVisible();
  await expect.element(page.getByRole('switch', { name: settings.advanced.proxy.label })).toBeVisible();
  await expect.element(page.getByText(settings.advanced.proxy.description)).toBeVisible();
});

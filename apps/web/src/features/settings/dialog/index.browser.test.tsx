import { expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { mockSettings, mount } from '../test-utils';

it('navigates between panels by URL and restores the previous panel on back', async () => {
  await page.viewport(1280, 850);
  mockSettings();
  const router = await mount('/settings');
  const appearance = page.getByRole('heading', { name: 'Appearance' });
  await expect.element(appearance).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/appearance');
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await expect.element(page.getByText('In-app notifications', { exact: true })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/notifications');
  await router.navigate(-1);
  await expect.element(appearance).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(router.state.location.pathname).toBe('/');
});

it('searches across panels and switches sections from the narrow settings menu', async () => {
  await page.viewport(375, 750);
  mockSettings();
  const router = await mount('/settings/workspace/language');
  await expect.element(page.getByRole('combobox', { name: 'Language' })).toHaveTextContent('System');
  const search = page.getByRole('combobox', { name: 'Search settings' });
  await search.fill('unmatched');
  await expect.element(page.getByText('No settings found')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(search).toHaveValue('');
  await search.fill('sidebar');
  await expect.element(page.getByRole('option', { name: /Toggle sidebar/ })).toBeVisible();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('textbox', { name: 'Toggle sidebar shortcut' })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/shortcuts');
  await expect.element(search).toHaveValue('');
  const trigger = page.getByRole('button', { name: 'Settings sections' });
  expect(trigger.element().getBoundingClientRect().right).toBeLessThan(search.element().getBoundingClientRect().left);
  await trigger.click();
  const menu = page.getByRole('menu');
  await expect.element(menu.getByRole('menuitem', { name: 'Keyboard shortcuts' })).toHaveAttribute('aria-current', 'page');
  await expect.element(menu.getByRole('menuitem', { name: 'Library' })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(trigger).toHaveFocus();
  await trigger.click();
  await menu.getByRole('menuitem', { name: 'Appearance' }).click();
  await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect.element(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
});

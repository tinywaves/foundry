import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { minimumWindowWidth, mockSettings, mount } from './test-utils';

it('navigates between panels by URL and restores the previous panel on back', async () => {
  await page.viewport(1280, 850);
  mockSettings();
  const router = await mount('/settings');
  const language = page.getByRole('heading', { name: 'Language & region', exact: true });
  await expect.element(language).toBeVisible();
  await expect.element(page.getByRole('combobox', { name: 'Language' })).toHaveTextContent('System');
  expect(router.state.location.pathname).toBe('/settings/workspace/language');
  await page.getByRole('button', { name: 'Advanced', exact: true }).click();
  await expect.element(page.getByRole('switch', { name: 'Use system proxy' })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/advanced');
  await router.navigate(-1);
  await expect.element(language).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(router.state.location.pathname).toBe('/');
});

it('switches sections directly from the sidebar at the minimum width', async () => {
  await page.viewport(minimumWindowWidth, 750);
  mockSettings();
  const router = await mount('/settings/workspace/language');
  await expect.element(page.getByRole('combobox', { name: 'Language' })).toHaveTextContent('System');
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  expect(nav.element().querySelector('input')).toBeNull();
  await nav.getByRole('button', { name: 'Advanced', exact: true }).click();
  await expect.element(page.getByRole('heading', { name: 'Advanced', exact: true })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/advanced');
  await nav.getByRole('button', { name: 'Language & region', exact: true }).click();
  await expect.element(page.getByRole('combobox', { name: 'Language' })).toHaveTextContent('System');
});

import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { client } from '#app/data/client';
import { minimumWindowWidth, mockSettings, mount } from './test-utils';

it('navigates between panels by URL and restores the previous panel on back', async () => {
  await page.viewport(1280, 850);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const router = await mount('/settings');
  const advanced = page.getByRole('heading', { name: 'Advanced', exact: true });
  await expect.element(advanced).toBeVisible();
  await expect.element(page.getByRole('switch', { name: 'Use system proxy' })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/advanced');
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await nav.getByRole('button', { name: 'Library', exact: true }).click();
  await expect.element(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/features/library');
  await router.navigate(-1);
  await expect.element(advanced).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(router.state.location.pathname).toBe('/');
});

it('switches sections directly from the sidebar at the minimum width', async () => {
  await page.viewport(minimumWindowWidth, 750);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const router = await mount('/settings/features/library');
  await expect.element(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  expect(nav.element().querySelector('input')).toBeNull();
  await nav.getByRole('button', { name: 'Advanced', exact: true }).click();
  await expect.element(page.getByRole('heading', { name: 'Advanced', exact: true })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/advanced');
  await nav.getByRole('button', { name: 'Library', exact: true }).click();
  await expect.element(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
});

import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { client } from '#app/data/client';
import { minimumWindowWidth, mockSettings, mount } from './test-utils';

it.each([1280, minimumWindowWidth])('opens the remaining Library panel at %ipx and returns on close', async (width) => {
  await page.viewport(width, 750);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const router = await mount('/settings');
  await expect.element(page.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/features/library');
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await expect.element(nav.getByText('Features', { exact: true })).toBeVisible();
  await expect.element(nav.getByText('Workspace', { exact: true })).not.toBeInTheDocument();
  await expect.element(nav.getByRole('button', { name: 'Library', exact: true })).toBeVisible();
  expect(nav.getByRole('button').all()).toHaveLength(1);
  expect(nav.element().querySelector('input')).toBeNull();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(router.state.location.pathname).toBe('/');
});

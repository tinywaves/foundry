import { expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { mockSettings, mount } from '../../../features/settings/test-utils';

it('expands Library from the keyboard and keeps Sites in sync with browser history', async () => {
  await page.viewport(1280, 850);
  mockSettings();
  const router = await mount('/');
  const library = page.getByRole('button', { name: 'Library' });
  const sites = page.getByRole('link', { name: 'Sites' });
  const main = page.getByRole('main');
  await expect.element(page.getByRole('button', { name: 'Open Source' })).not.toBeInTheDocument();
  await expect.element(sites).toHaveAttribute('href', '/library/sites');
  await library.click();
  await expect.element(library).toHaveAttribute('aria-expanded', 'false');
  await expect.element(sites).not.toBeInTheDocument();
  await userEvent.keyboard('{Enter}');
  await expect.element(library).toHaveAttribute('aria-expanded', 'true');
  await userEvent.keyboard('{Tab}');
  await expect.element(sites).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(main).toHaveTextContent('hello world');
  expect(router.state.location.pathname).toBe('/library/sites');
  await expect.element(sites).toHaveAttribute('aria-current', 'page');
  await router.navigate(-1);
  await expect.element(main).not.toHaveTextContent('hello world');
  await expect.element(sites).not.toHaveAttribute('aria-current');
  await router.navigate(1);
  await expect.element(main).toHaveTextContent('hello world');
});

it('returns to a bookmarked Sites page after changing settings panels', async () => {
  await page.viewport(1280, 850);
  mockSettings();
  const router = await mount('/library/sites');
  const main = page.getByRole('main');
  await expect.element(main).toHaveTextContent('hello world');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect.element(main).toHaveTextContent('hello world');
  expect(router.state.location.pathname).toBe('/library/sites');
});

it('closes the narrow navigation drawer when opening Sites', async () => {
  await page.viewport(375, 750);
  mockSettings();
  await mount('/');
  const open = page.getByRole('button', { name: 'Open navigation' });
  await open.click();
  await page.getByRole('link', { name: 'Sites' }).click();
  await expect.element(open).toBeVisible();
  await expect.element(page.getByRole('main')).toHaveTextContent('hello world');
});

it('keeps the sidebar preview open while moving to the expand button on macOS', async ({ onTestFinished }) => {
  await page.viewport(1280, 850);
  const bodyId = document.body.id;
  document.body.id = 'root';
  document.documentElement.dataset.titlebar = 'hidden';
  onTestFinished(() => {
    document.body.id = bodyId;
    delete document.documentElement.dataset.titlebar;
  });
  mockSettings();
  await mount('/');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
  const expand = page.getByRole('button', { name: 'Expand sidebar' });
  const edge = page.getByRole('button', { name: 'Show sidebar' });
  const main = page.getByRole('main');

  await collapse.click();
  await edge.hover();
  await expect.element(sidebar).toBeVisible();
  // Browser automation skips Electron's native hit testing in draggable regions.
  expect(getComputedStyle(sidebar.element()).getPropertyValue('app-region')).toBe('no-drag');
  await expand.hover();
  await expect.element(sidebar).toBeVisible();
  await main.hover();
  await expect.element(edge).toBeVisible();

  await edge.hover();
  await expand.click();
  await main.hover();
  await expect.element(collapse).toBeVisible();
  await expect.element(sidebar).toBeVisible();
  expect(getComputedStyle(sidebar.element()).getPropertyValue('app-region')).not.toBe('no-drag');
});

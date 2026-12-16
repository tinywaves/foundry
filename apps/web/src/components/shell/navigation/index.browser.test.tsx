import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { mockSettings, mount } from '../../../features/settings/test-utils';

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

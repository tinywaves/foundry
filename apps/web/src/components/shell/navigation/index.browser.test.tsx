import { beforeEach, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { mockSettings, mount } from '../../../features/settings/test-utils';
import { client } from '../../../app/client';

beforeEach(() => {
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
});

const pages = [
  { text: 'No providers yet', group: 'Agents', name: 'Providers', path: '/agents/providers' },
  { text: 'hello world', group: 'Library', name: 'Sites', path: '/library/sites' },
];

it.each(pages)('expands $group from the keyboard and keeps $name in sync with browser history', async ({ group, name, path, text }) => {
  await page.viewport(1280, 850);
  mockSettings();
  const router = await mount('/');
  const section = page.getByRole('button', { name: group });
  const link = page.getByRole('link', { name });
  const content = page.getByRole('main').getByText(text, { exact: true });
  await expect.element(page.getByRole('button', { name: 'Open Source' })).not.toBeInTheDocument();
  await expect.element(page.getByRole('button', { name: 'Acme Corp' })).not.toBeInTheDocument();
  await expect.element(link).toHaveAttribute('href', path);
  await section.click();
  await expect.element(section).toHaveAttribute('aria-expanded', 'false');
  await expect.element(link).not.toBeInTheDocument();
  await userEvent.keyboard('{Enter}');
  await expect.element(section).toHaveAttribute('aria-expanded', 'true');
  await userEvent.keyboard('{Tab}');
  await expect.element(link).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(content).toBeVisible();
  expect(router.state.location.pathname).toBe(path);
  await expect.element(link).toHaveAttribute('aria-current', 'page');
  await router.navigate(-1);
  await expect.element(content).not.toBeInTheDocument();
  await expect.element(link).not.toHaveAttribute('aria-current');
  await router.navigate(1);
  await expect.element(content).toBeVisible();
});

it.each(pages)('returns to a bookmarked $name page after changing settings panels', async ({ path, text }) => {
  await page.viewport(1280, 850);
  mockSettings();
  const router = await mount(path);
  const content = page.getByRole('main').getByText(text, { exact: true });
  await expect.element(content).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Notifications', exact: true }).click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect.element(content).toBeVisible();
  expect(router.state.location.pathname).toBe(path);
});

it.each(pages)('closes the narrow navigation drawer when opening $name', async ({ name, text }) => {
  await page.viewport(375, 750);
  mockSettings();
  await mount('/');
  const open = page.getByRole('button', { name: 'Open navigation' });
  await open.click();
  await page.getByRole('link', { name }).click();
  await expect.element(open).toBeVisible();
  await expect.element(page.getByRole('main').getByText(text, { exact: true })).toBeVisible();
});

it('highlights an inactive sidebar link only while hovered', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  await mount('/agents/providers');
  const sites = page.getByRole('link', { name: 'Sites' });
  const main = page.getByRole('main');
  await main.hover();
  const background = () => getComputedStyle(sites.element()).backgroundColor;
  const resting = background();
  await sites.hover();
  await expect.poll(background).not.toBe(resting);
  await main.hover();
  await expect.poll(background).toBe(resting);
});

it.each([1280, 375])('reserves one toolbar row only on Providers at %ipx', async (width) => {
  await page.viewport(width, 750);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockReturnValue(Promise.withResolvers<never>().promise);
  const router = await mount('/agents/providers');
  const main = page.getByRole('main');
  const add = main.getByRole('button', { name: 'Add provider' });
  const content = main.getByText('Loading providers…', { exact: true });
  await expect.element(add).toBeEnabled();
  await expect.element(content).toBeVisible();
  const bounds = main.element().getBoundingClientRect();
  const button = add.element().getBoundingClientRect();
  const providers = content.element().getBoundingClientRect();
  expect(button.right).toBe(bounds.right - 16);
  expect(button.top + button.height / 2).toBe(bounds.top + 24);
  expect(providers.left).toBe(bounds.left + 16);
  if (width === 375) {
    const toggle = page.getByRole('button', { name: 'Open navigation' }).element().getBoundingClientRect();
    expect(toggle.top + toggle.height / 2).toBe(button.top + button.height / 2);
    expect(toggle.right).toBeLessThan(button.left);
  }

  await router.navigate('/library/sites');
  await expect.element(add).not.toBeInTheDocument();
  expect(main.getByText('hello world').element().getBoundingClientRect().top).toBe(providers.top - 48);
});

it('starts at the minimum desktop width and keeps both footer actions visible', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  await mount('/');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const handle = page.getByRole('separator', { name: 'Resize sidebar' });
  const width = () => sidebar.element().getBoundingClientRect().width;
  expect(width()).toBe(220);

  const settings = sidebar.getByRole('button', { name: 'Settings', exact: true }).element();
  const server = sidebar.getByRole('button', { name: /Local Server/ }).element();
  for (const button of [settings, server]) {
    expect(button.querySelector('svg')).toBeVisible();
    expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
  }
  expect(settings.getBoundingClientRect().right).toBeLessThanOrEqual(server.getBoundingClientRect().left);
  expect(server.getBoundingClientRect().right).toBeLessThanOrEqual(sidebar.element().getBoundingClientRect().right);

  handle.element().focus();
  await userEvent.keyboard('{End}');
  await expect.poll(width).toBe(420);
  await userEvent.keyboard('{Home}{ArrowLeft}');
  await expect.poll(width).toBe(220);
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

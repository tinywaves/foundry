import { beforeEach, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { colorTheme, interfaceFont } from '@foundry/contracts';
import { minimumWindowWidth, mockSettings, mount } from '../../../features/settings/test-utils';
import { client } from '#app/data/client';

beforeEach(() => {
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
});

const pages = [
  { text: 'No providers yet', group: 'Agents', name: 'Providers', path: '/agents/providers' },
  { text: 'hello world', group: 'Library', name: 'Sites', path: '/library/sites' },
];

function enableMacTitlebar() {
  document.documentElement.dataset.titlebar = 'hidden';
  return () => {
    delete document.documentElement.dataset.titlebar;
  };
}

it('lets keyboard users skip the sidebar without changing the route', async () => {
  mockSettings();
  const router = await mount('/library/sites');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await userEvent.keyboard('{Tab}');
  await expect.element(skip).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('main')).toHaveFocus();
  expect(router.state.location.pathname).toBe('/library/sites');
  expect(router.state.location.hash).toBe('');
});

it('follows live interface font changes and restores the system font', async () => {
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  await mount('/');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const font = () => getComputedStyle(sidebar.element()).fontFamily;
  await expect.poll(font).toContain('system-ui');
  await expect.poll(() => vi.mocked(client.subscribe).mock.calls.length).toBe(1);
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  list.mockResolvedValue([{ key: interfaceFont, value: 'Example Sans', updatedAt: 1 }]);
  refresh({ type: 'settings.changed', key: interfaceFont });
  await expect.poll(font).toContain('Example Sans');
  list.mockResolvedValue([]);
  refresh({ type: 'settings.changed', key: interfaceFont });
  await expect.poll(font).toContain('system-ui');
});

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

it.each(pages)('returns to the bookmarked $name page after closing the settings dialog', async ({ path, text }) => {
  await page.viewport(1280, 850);
  mockSettings();
  const router = await mount(path);
  const content = page.getByRole('main').getByText(text, { exact: true });
  await expect.element(content).toBeVisible();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(content).toBeVisible();
  expect(router.state.location.pathname).toBe(path);
});

function mockSettingsMenu() {
  const listeners = new Set<() => void>();
  vi.stubGlobal('foundryDesktop', {
    isMac: true,
    onOpenSettings(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
  return () => {
    expect(listeners.size).toBe(1);
    for (const listener of listeners) {
      listener();
    }
  };
}

it('opens Settings from the macOS menu with the sidebar collapsed and keeps the active panel', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const openSettings = mockSettingsMenu();
  const router = await mount('/library/sites');
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  const edge = page.getByRole('button', { name: 'Show sidebar' });
  await expect.element(edge).toBeVisible();
  openSettings();
  const dialog = page.getByRole('dialog', { name: 'Settings' });
  await expect.element(dialog).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/appearance');
  await dialog.getByRole('button', { name: 'Advanced' }).click();
  await expect.element(dialog.getByRole('switch', { name: 'Use system proxy' })).toBeVisible();
  const current = router.state.location;
  openSettings();
  expect(router.state.location).toBe(current);
  await userEvent.keyboard('{Escape}');
  await expect.element(edge).toBeVisible();
  expect(router.state.location.pathname).toBe('/library/sites');
});

it('returns from macOS Settings to the focused provider draft without saving or closing it', async () => {
  mockSettings();
  const openSettings = mockSettingsMenu();
  const router = await mount('/agents/providers');
  await page.getByRole('button', { name: 'Add provider' }).click();
  const name = page.getByRole('textbox', { name: /^Name/ });
  await name.fill('Unfinished provider');
  openSettings();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect.element(settings).toHaveFocus();
  await settings.getByRole('button', { name: 'Notifications' }).click();
  await userEvent.keyboard('{Escape}');
  await expect.element(settings).not.toBeInTheDocument();
  await expect.element(name).toHaveValue('Unfinished provider');
  await expect.element(name).toHaveFocus();
  expect(router.state.location.pathname).toBe('/agents/providers');
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
});

it('uses the same highlight for hover and selection in both light sidebars', async () => {
  await page.viewport(1280, 800);
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: colorTheme, value: 'light', updatedAt: 1 }]);
  await mount('/agents/providers');
  await expect.element(document.documentElement).toHaveClass('light');
  const providers = page.getByRole('link', { name: 'Providers' });
  const sites = page.getByRole('link', { name: 'Sites' });
  const main = page.getByRole('main');
  await main.hover();
  const background = () => getComputedStyle(sites.element()).backgroundColor;
  const resting = background();
  await sites.hover();
  await expect.poll(background).not.toBe(resting);
  const highlight = background();
  expect(getComputedStyle(providers.element()).backgroundColor).toBe(highlight);
  await main.hover();
  await expect.poll(background).toBe(resting);

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const appearance = page.getByRole('button', { name: 'Appearance' });
  const notifications = page.getByRole('button', { name: 'Notifications' });
  await notifications.hover();
  expect(getComputedStyle(appearance.element()).backgroundColor).toBe(highlight);
  expect(getComputedStyle(notifications.element()).backgroundColor).toBe(highlight);
});

it.each([1280, minimumWindowWidth])('aligns the sidebar controls with the compact page header at %ipx', async (width) => {
  await page.viewport(width, 750);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockReturnValue(Promise.withResolvers<never>().promise);
  const router = await mount('/agents/providers');
  const main = page.getByRole('main');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const logo = sidebar.getByRole('img', { name: 'Foundry' });
  const trigger = sidebar.getByRole('button', { name: 'Collapse sidebar' });
  const add = main.getByRole('button', { name: 'Add provider' });
  const content = main.getByRole('status');
  await expect.element(add).toBeEnabled();
  await expect.element(content).toBeVisible();
  await expect.element(content).toHaveTextContent('Loading providers…');
  const bounds = main.element().getBoundingClientRect();
  const header = add.element().closest('header')!.getBoundingClientRect();
  const button = add.element().getBoundingClientRect();
  const providers = content.element().getBoundingClientRect();
  expect(header.height).toBe(40);
  const centerY = header.top + header.height / 2;
  for (const icon of [logo.element(), trigger.element().querySelector('svg')!]) {
    const box = icon.getBoundingClientRect();
    expect(box.top + box.height / 2).toBe(centerY);
    expect(box.right).toBeLessThan(bounds.left);
  }
  await expect.element(main.getByRole('button', { name: 'Collapse sidebar' })).not.toBeInTheDocument();
  await expect.element(main.getByRole('navigation')).not.toBeInTheDocument();
  await expect.element(main.getByRole('separator')).not.toBeInTheDocument();
  expect(button.right).toBe(bounds.right - 12);
  expect(button.top + button.height / 2).toBe(centerY);
  expect(providers.left).toBe(bounds.left + 12);
  expect(providers.top).toBe(header.bottom + 8);
  const providersContent = content.element().parentElement!;
  expect(providersContent.getBoundingClientRect().top).toBe(header.bottom);
  expect(getComputedStyle(providersContent).padding).toBe('8px 12px');

  await router.navigate('/library/sites');
  await expect.element(add).not.toBeInTheDocument();
  await expect.element(trigger).toBeVisible();
  const sitesContent = main.getByText('hello world').element().parentElement!;
  expect(sitesContent.getBoundingClientRect().top).toBe(header.bottom);
  expect(getComputedStyle(sitesContent).padding).toBe('8px 12px');
});

it('skips the logo and focuses the sidebar buttons without showing tooltips', async () => {
  mockSettings();
  const router = await mount('/library/sites');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  await expect.element(sidebar.getByRole('link', { name: 'Foundry' })).not.toBeInTheDocument();
  await sidebar.getByRole('img', { name: 'Foundry' }).click();
  expect(router.state.location.pathname).toBe('/library/sites');
  page.getByRole('link', { name: 'Skip to content' }).element().focus();
  for (const name of ['Settings', 'Collapse sidebar']) {
    const button = sidebar.getByRole('button', { name, exact: true });
    await userEvent.keyboard('{Tab}');
    await expect.element(button).toHaveFocus();
    await expect.element(button).not.toHaveAttribute('title');
    await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  }
});

it('starts sidebar navigation with Agents directly after the toggle', async () => {
  mockSettings();
  await mount('/');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  await expect.element(sidebar.getByText('Menu', { exact: true })).not.toBeInTheDocument();
  await expect.element(sidebar.getByText('Search', { exact: true })).not.toBeInTheDocument();
  sidebar.getByRole('button', { name: 'Collapse sidebar' }).element().focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(sidebar.getByRole('button', { name: 'Agents' })).toHaveFocus();
});

it('keeps the Settings icon beside the sidebar toggle as the sidebar resizes', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  await mount('/');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const handle = page.getByRole('separator', { name: 'Resize sidebar' });
  const width = () => sidebar.element().getBoundingClientRect().width;
  expect(width()).toBe(240);

  expect(sidebar.element().querySelector('[data-slot="sidebar-footer"]')).toBeNull();
  function checkAlignment() {
    const settings = sidebar.getByRole('button', { name: 'Settings', exact: true }).element();
    const toggle = sidebar.getByRole('button', { name: /^(Collapse|Expand) sidebar$/ }).element();
    expect(settings.textContent).toBe('');
    expect(settings.querySelector('svg')).toBeVisible();
    const button = settings.getBoundingClientRect();
    const trigger = toggle.getBoundingClientRect();
    expect(button.right).toBe(trigger.left);
    expect(button.top).toBe(trigger.top);
    expect(button.width).toBe(trigger.width);
    expect(button.height).toBe(trigger.height);
  }
  checkAlignment();

  handle.element().focus();
  await userEvent.keyboard('{End}');
  await expect.poll(width).toBe(420);
  checkAlignment();
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect.element(sidebar).not.toBeInTheDocument();
  await page.getByRole('button', { name: 'Show sidebar' }).hover();
  await expect.poll(width).toBe(420);
  checkAlignment();
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect.poll(width).toBe(420);
  handle.element().focus();
  await userEvent.keyboard('{Home}{ArrowLeft}');
  await expect.poll(width).toBe(240);
});

it('clears the macOS controls and previews the hidden sidebar without moving content', async ({ onTestFinished }) => {
  await page.viewport(1280, 850);
  onTestFinished(enableMacTitlebar());
  mockSettings();
  await mount('/');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const collapse = page.getByRole('button', { name: 'Collapse sidebar' });
  const expand = page.getByRole('button', { name: 'Expand sidebar' });
  const edge = page.getByRole('button', { name: 'Show sidebar' });
  const main = page.getByRole('main');

  const header = collapse.element().closest('[data-slot="sidebar-header"]')!;
  const logo = sidebar.getByRole('img', { name: 'Foundry' });
  const settings = sidebar.getByRole('button', { name: 'Settings', exact: true });
  expect(logo.element().getBoundingClientRect().left).toBeGreaterThanOrEqual(78);
  expect(settings.element().getBoundingClientRect().left).toBeGreaterThan(logo.element().getBoundingClientRect().right);
  expect(getComputedStyle(header).getPropertyValue('app-region')).toBe('drag');
  expect(getComputedStyle(settings.element()).getPropertyValue('app-region')).toBe('no-drag');
  expect(getComputedStyle(collapse.element()).getPropertyValue('app-region')).toBe('no-drag');
  await collapse.click();
  await expect.element(sidebar).not.toBeInTheDocument();
  await expect.element(expand).not.toBeInTheDocument();
  const bounds = () => main.element().getBoundingClientRect();
  expect(bounds().left).toBe(0);
  expect(bounds().width).toBe(1280);
  const toolbar = main.element().querySelector('header')!;
  expect(edge.element().getBoundingClientRect().top).toBe(toolbar.getBoundingClientRect().bottom);
  expect(getComputedStyle(toolbar).paddingInlineStart).toBe('90px');
  await edge.hover();
  await expect.element(sidebar).toBeVisible();
  expect(bounds().left).toBe(0);
  expect(logo.element().getBoundingClientRect().left).toBeGreaterThanOrEqual(78);
  // Browser automation skips Electron's native hit testing in draggable regions.
  expect(getComputedStyle(sidebar.element()).getPropertyValue('app-region')).toBe('no-drag');
  await expand.hover();
  await expect.element(sidebar).toBeVisible();
  await main.hover();
  await expect.element(edge).toBeVisible();
  await expect.element(sidebar).not.toBeInTheDocument();
});

it('keeps the provider editor below the macOS title bar at minimum window size', async ({ onTestFinished }) => {
  await page.viewport(minimumWindowWidth, 600);
  onTestFinished(enableMacTitlebar());
  mockSettings();
  await mount('/agents/providers');
  const toolbar = page.getByRole('main').element().querySelector('header')!;
  await page.getByRole('button', { name: 'Add provider' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add provider' });
  await expect.element(dialog).toBeVisible();
  await Promise.all(dialog.element().getAnimations().map((animation) => animation.finished));
  expect(dialog.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(toolbar.getBoundingClientRect().bottom);
});

it('keeps System clickable when a long font menu opens upward over the macOS title bar', async ({ onTestFinished }) => {
  await page.viewport(minimumWindowWidth, 600);
  onTestFinished(enableMacTitlebar());
  mockSettings();
  const fonts = Array.from({ length: 80 }, (_, index) => `Font ${index}`);
  vi.spyOn(client.settings, 'fonts').mockResolvedValue(fonts);
  await mount('/settings/workspace/appearance');
  const trigger = page.getByRole('combobox', { name: 'Monospace font' });
  await trigger.click();
  await page.getByRole('option', { name: 'Font 78', exact: true }).click();
  await expect.element(trigger).toHaveTextContent('Font 78');
  await trigger.click();
  const system = page.getByRole('option', { name: 'System', exact: true });
  await expect.element(page.getByRole('option', { name: 'Font 78', exact: true })).toHaveFocus();
  const popup = system.element().closest('[data-slot="select-content"]')!;
  await expect.poll(() => popup.scrollTop).toBeGreaterThan(0);
  await userEvent.keyboard('{Home}');
  await expect.element(system).toHaveFocus();
  const toolbar = document.querySelector('[data-slot="page-toolbar"]')!;
  await expect.poll(() => {
    const bounds = system.element().getBoundingClientRect();
    return bounds.top >= 0 && bounds.top + bounds.height / 2 < toolbar.getBoundingClientRect().bottom;
  }).toBe(true);
  expect(popup.getBoundingClientRect().bottom).toBeLessThan(trigger.element().getBoundingClientRect().top);
  // Browser clicks bypass Electron's native draggable region.
  expect(getComputedStyle(popup).getPropertyValue('app-region')).toBe('no-drag');
  await system.click();
  await expect.element(trigger).toHaveTextContent('System');
  expect(getComputedStyle(toolbar).getPropertyValue('app-region')).toBe('drag');
});

it('lets the pointer cross the macOS title bar to pin the sidebar preview', async ({ onTestFinished }) => {
  await page.viewport(minimumWindowWidth, 600);
  onTestFinished(enableMacTitlebar());
  mockSettings();
  await mount('/library/sites');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const main = page.getByRole('main');
  const toolbar = main.element().querySelector('header')!;
  const collapse = sidebar.getByRole('button', { name: 'Collapse sidebar' });
  await collapse.click();
  expect(getComputedStyle(toolbar).getPropertyValue('app-region')).toBe('drag');
  await page.getByRole('button', { name: 'Show sidebar' }).hover();
  const expand = sidebar.getByRole('button', { name: 'Expand sidebar' });
  await expect.element(expand).toBeVisible();
  const button = expand.element().getBoundingClientRect();
  const y = button.top + button.height / 2;
  await sidebar.hover({ position: { x: button.left - 16, y: button.bottom + 12 } });
  await sidebar.hover({ position: { x: button.left - 8, y } });
  // Electron also hit-tests draggable elements underneath the floating sidebar.
  for (const x of [button.left - 8, button.left + button.width / 2]) {
    const regions = document.elementsFromPoint(x, y).filter((el) => getComputedStyle(el).getPropertyValue('app-region') === 'drag');
    expect(regions).toHaveLength(0);
  }
  await expand.hover();
  await expand.click();
  await main.hover();
  await expect.element(collapse).toBeVisible();
  expect(main.element().getBoundingClientRect().left).toBe(sidebar.element().getBoundingClientRect().width);
  expect(getComputedStyle(toolbar).getPropertyValue('app-region')).toBe('drag');
});

it('restores the hidden sidebar and its previous sections from the keyboard', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const router = await mount('/');
  const sidebar = page.getByRole('navigation', { name: 'Side navigation' });
  const agents = sidebar.getByRole('button', { name: 'Agents' });
  await agents.click();
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  const edge = page.getByRole('button', { name: 'Show sidebar' });
  edge.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(sidebar).toBeVisible();
  await expect.element(agents).toHaveAttribute('aria-expanded', 'false');
  await expect.element(page.getByRole('link', { name: 'Providers' })).not.toBeInTheDocument();
  await expect.element(sidebar.getByRole('button', { name: 'Settings' })).toBeVisible();
  agents.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(agents).toHaveAttribute('aria-expanded', 'true');
  await userEvent.keyboard('{Tab}');
  const link = sidebar.getByRole('link', { name: 'Providers' });
  await expect.element(link).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(link).toHaveAttribute('aria-current', 'page');
  expect(router.state.location.pathname).toBe('/agents/providers');
});

it('opens Settings from the sidebar preview and returns to the current page', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const router = await mount('/library/sites');
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await page.getByRole('button', { name: 'Show sidebar' }).hover();
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  await settings.hover();
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  await settings.click();
  await expect.element(page.getByRole('dialog')).toBeVisible();
  expect(router.state.location.pathname).toBe('/settings/workspace/appearance');
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/library/sites');
});

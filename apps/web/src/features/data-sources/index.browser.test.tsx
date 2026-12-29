import { ApiError } from '@foundry/client';
import type { D1Database, SourceStatus } from '@foundry/contracts';
import { beforeEach, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { client } from '#app/data/client';
import { resources } from '#app/i18n/locales';
import { minimumWindowWidth, mockLanguages, mockSettings, mount } from '../settings/test-utils';

const local = { id: 'local', from: 'local-sqlite', name: 'Local SQLite', config: {} } as const;
const remote = {
  id: '0c323e8e-20ed-46a1-a853-bdb43f676b93',
  from: 'cloudflare-d1',
  name: 'Shared',
  config: { accountId: 'a'.repeat(32), databaseId: '8e723e8e-20ed-46a1-a853-bdb43f676b91' },
} as const;
const status: SourceStatus = { active: 'local', problem: null, sources: [local, remote] };
const detail = { ...remote, config: { ...remote.config, apiToken: 'saved-token' } };
const path = '/settings/workspace/advanced';
const button = (name: string) => page.getByRole('button', { name, exact: true });
const sourceAction = (name: string, label: string) =>
  page.getByRole('listitem', { name, exact: true }).getByRole('button', { name: label, exact: true });
const picker = button('Data sources');
const submenuTrigger = page.getByRole('menuitem', { name: 'Add data source', exact: true });
const d1Name = 'Cloudflare D1 SQLite Database';
const d1 = page.getByRole('menuitem', { name: d1Name });
const d1Title = page.getByRole('heading', { name: `Configure ${d1Name}`, exact: true });
const token = page.getByLabelText(/^API Token/);
const databaseId = page.getByLabelText(/^Database ID/);
const listDatabases = button(`Show the ${d1Name} list`);
const refreshDatabases = button('Refresh databases');
const loadingDatabases = button(`Loading ${d1Name} list…`);
const lookupWarning = button(`Could not load the ${d1Name} list.`);
const database = { name: 'Workspace', id: remote.config.databaseId };

beforeEach(() => {
  vi.spyOn(client.sources, 'd1Databases').mockResolvedValue([]);
  vi.spyOn(client.sources, 'get').mockResolvedValue(detail);
});

async function openD1Form() {
  mockSettings();
  await mount(path);
  await button('Manage data sources').click();
  await button('Add data source').click();
  await button(d1Name).click();
  await page.getByLabelText(/^Name/).fill(remote.name);
  await page.getByLabelText(/^Account ID/).fill(remote.config.accountId);
}

it.each([local, remote])('explains the setting when $name is active', async (source) => {
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue({ ...status, active: source.id });
  await mount(path);
  await expect.element(picker).toHaveTextContent(source.name);
  await expect.element(page.getByText('Data sources', { exact: true })).toBeVisible();
  await expect.element(page.getByText('Choose where Foundry reads and writes your data.')).toBeVisible();
});

it.each(['en', 'zh-Hans', 'zh-Hant', 'ja', 'ko'] as const)('aligns Cloudflare D1 SQLite Database labels and shows one configuration tip on hover in %s', async (locale) => {
  await page.viewport(minimumWindowWidth, 600);
  mockLanguages([locale]);
  mockSettings();
  const { sources } = resources[locale].translation;
  await mount(path);
  await expect.element(page.getByText(sources.description)).toBeVisible();
  await button(sources.manage).click();
  await button(sources.addSource).click();
  await button(d1Name).click();
  const title = locale === 'zh-Hans' ? `配置 ${d1Name}` : sources.configure.replace('{{name}}', () => d1Name);
  await expect.element(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  const tooltip = page.getByRole('tooltip');
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(page.getByText(/config\.json/)).not.toBeInTheDocument();
  await expect.element(button(sources.show)).toBeDisabled();
  await expect.element(button(sources.listDatabases)).toBeDisabled();
  await expect.element(button(sources.refreshDatabases)).toBeDisabled();
  const dialog = page.getByRole('dialog').element();
  expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
  const footer = dialog.querySelector<HTMLElement>('[data-slot="dialog-footer"]')!;
  const [test, cancel, add] = footer.querySelectorAll('button');
  expect(test.textContent).toBe(sources.test);
  expect(cancel.textContent).toBe(resources[locale].translation.providers.cancel);
  expect(add.textContent).toBe(sources.add);
  expect(test.offsetLeft).toBe(footer.offsetLeft);
  expect(add.offsetLeft - cancel.offsetLeft - cancel.offsetWidth).toBeCloseTo(8, 0);
  expect(add.offsetLeft + add.offsetWidth).toBe(footer.offsetLeft + footer.offsetWidth);
  expect([test, cancel, add].map((item) => item.offsetHeight)).toEqual([28, 28, 28]);
  const rows = dialog.querySelectorAll<HTMLElement>(':scope #source-form > div > :first-child');
  expect(Array.from(rows, (row) => row.offsetHeight)).toEqual([16, 16, 16, 16]);
  await button(sources.configInfo).hover();
  await expect.element(tooltip).toBeVisible();
  expect(tooltip.element().querySelectorAll('p')).toHaveLength(1);
  expect(tooltip.element().textContent).toBe(sources.storageHint.replace('<code>config.json</code>', 'config.json'));
  expect(tooltip.element().querySelector('code.font-mono')?.textContent).toBe('config.json');
  await page.getByLabelText(/^Account ID/).hover();
  await expect.element(tooltip).not.toBeInTheDocument();
});

it('shows the Cloudflare D1 SQLite Database configuration tip on keyboard focus while editing', async () => {
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const { sources } = resources.en.translation;
  await mount(path);
  await button(sources.manage).click();
  await sourceAction(remote.name, sources.edit).click();
  await expect.element(d1Title).toBeVisible();
  const tooltip = page.getByRole('tooltip');
  await expect.element(tooltip).not.toBeInTheDocument();
  const name = page.getByLabelText(/^Name/);
  await name.click();
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  await expect.element(button(sources.configInfo)).toHaveFocus();
  await expect.element(tooltip.getByText('config.json', { exact: true })).toBeVisible();
  expect(tooltip.element().textContent).toBe(sources.storageHint.replace('<code>config.json</code>', 'config.json'));
  await userEvent.keyboard('{Tab}');
  await expect.element(name).toHaveFocus();
  await expect.element(tooltip).not.toBeInTheDocument();
});

it.each([local.id, remote.id])('keeps long source names inside the trigger width with %s active', async (active) => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const source = { ...remote, name: `${d1Name} test` };
  vi.mocked(client.sources.list).mockResolvedValue({ ...status, active, sources: [local, source] });
  await mount(path);
  await expect.element(picker).toBeVisible();
  const dialog = page.getByRole('dialog').element();
  await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
  await picker.click();
  const option = page.getByRole('menuitemradio', { name: source.name, exact: true });
  await expect.element(option).toHaveAttribute('aria-checked', String(active === remote.id));
  const localOption = page.getByRole('menuitemradio', { name: local.name, exact: true });
  const localIcon = localOption.element().querySelector(':scope > svg');
  const remoteIcon = option.element().querySelector('img');
  expect(localIcon).toBeVisible();
  expect(remoteIcon).toBeVisible();
  expect(picker.element().firstElementChild).toEqual(active === local.id ? localIcon : remoteIcon);
  const menu = page.getByRole('menu').element();
  const trigger = picker.element().getBoundingClientRect();
  expect(menu.getBoundingClientRect().left).toBeCloseTo(trigger.left, 0);
  expect(menu.getBoundingClientRect().right).toBeCloseTo(trigger.right, 0);
  expect(menu.scrollWidth).toBe(menu.clientWidth);
  const label = option.getByText(source.name).element();
  expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
  expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
  if (active !== remote.id) {
    return;
  }
  const check = option.element().querySelector('svg')!;
  expect(check).toBeVisible();
  expect(check.getBoundingClientRect().left).toBeGreaterThan(label.getBoundingClientRect().right);
});

it.each([
  [minimumWindowWidth, 'left'],
  [1152, 'left'],
  // At 1280px the system font can make the submenu too wide for the right side.
  [1440, 'right'],
] as const)('aligns the source menu at %ipx and opens the Cloudflare D1 SQLite Database submenu on the %s', async (width, side) => {
  await page.viewport(width, 600);
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const execute = vi.spyOn(client.sources, 'execute');
  await mount(path);
  await expect.element(picker).toBeVisible();
  const dialog = page.getByRole('dialog').element();
  await Promise.all(dialog.getAnimations().map((animation) => animation.finished));
  await picker.click();
  await expect.element(page.getByRole('menuitemradio', { name: local.name })).toHaveAttribute('aria-checked', 'true');
  const trigger = picker.element().getBoundingClientRect();
  const menu = page.getByRole('menu').element();
  expect(menu.getBoundingClientRect().left).toBeCloseTo(trigger.left, 0);
  expect(menu.getBoundingClientRect().right).toBeCloseTo(trigger.right, 0);
  await submenuTrigger.hover();
  await expect.element(d1).toBeVisible();
  expect(d1.element().querySelector('img')).toBeVisible();
  const bounds = d1.element().closest('[role="menu"]')!.getBoundingClientRect();
  if (side === 'right') {
    expect(bounds.left).toBeGreaterThan(trigger.right);
  } else {
    expect(bounds.right).toBeLessThan(trigger.left);
  }
  expect(bounds.left).toBeGreaterThanOrEqual(0);
  expect(bounds.right).toBeLessThanOrEqual(width);
  expect(menu.getBoundingClientRect().right).toBeCloseTo(trigger.right, 0);
  expect(d1.element().scrollWidth).toBeLessThanOrEqual(d1.element().clientWidth);
  expect(d1.element().clientHeight).toBe(submenuTrigger.element().clientHeight);
  await d1.click();
  await expect.element(d1Title).toBeVisible();
  await expect.element(page.getByLabelText(/^Name/)).toHaveFocus();
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  await expect.element(page.getByLabelText(/^Account ID/)).toBeVisible();
  expect(execute).not.toHaveBeenCalled();
});

it('expands source types inline on activation and supports keyboard selection', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const execute = vi.spyOn(client.sources, 'execute');
  await mount(path);
  await button('Manage data sources').click();
  const add = button('Add data source');
  const option = button(d1Name);
  await expect.element(add).toHaveAttribute('aria-expanded', 'false');
  await add.hover();
  await expect.element(option).not.toBeInTheDocument();
  await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
  add.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(add).toHaveAttribute('aria-expanded', 'true');
  await expect.element(option).toBeVisible();
  expect(option.element().querySelector('img')).toBeVisible();
  await expect.element(d1Title).not.toBeInTheDocument();
  await userEvent.keyboard(' ');
  await expect.element(add).toHaveAttribute('aria-expanded', 'false');
  await expect.element(option).not.toBeInTheDocument();
  await userEvent.keyboard(' ');
  await userEvent.keyboard('{Tab}');
  await expect.element(option).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(d1Title).toBeVisible();
  await expect.element(page.getByLabelText(/^Name/)).toHaveFocus();
  expect(execute).not.toHaveBeenCalled();
  expect(client.sources.d1Databases).not.toHaveBeenCalled();
});

it('keeps the inline add action visible below a long list of saved sources', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const connections = Array.from({ length: 20 }, (_, index) => ({
    ...remote,
    id: `0c323e8e-20ed-46a1-a853-bdb43f676b${String(index).padStart(2, '0')}`,
    name: `Remote ${index}`,
    config: { ...remote.config, databaseId: `database-${index}` },
  }));
  vi.mocked(client.sources.list).mockResolvedValue({ ...status, sources: [local, ...connections] });
  await mount(path);
  await button('Manage data sources').click();
  const dialog = page.getByRole('dialog', { name: 'Manage data sources' });
  const add = button('Add data source');
  await add.click();
  const option = dialog.getByRole('button', { name: d1Name });
  await expect.element(option).toBeVisible();
  const list = dialog.getByRole('list', { name: 'Data sources' }).element();
  expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
  expect(list.getBoundingClientRect().bottom).toBeLessThanOrEqual(add.element().getBoundingClientRect().top);
  expect(option.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(add.element().getBoundingClientRect().bottom);
  await expect.poll(() => option.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(dialog.element().getBoundingClientRect().bottom);
  await add.click();
  await expect.element(add).toHaveAttribute('aria-expanded', 'false');
});

it('switches saved sources directly and keeps the current selection after a failed switch', async () => {
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const execute = vi.spyOn(client.sources, 'execute').mockRejectedValue(new ApiError('SOURCE_UNAVAILABLE', 'Offline'));
  await mount(path);
  await picker.click();
  await page.getByRole('menuitemradio', { name: local.name }).click();
  expect(execute).not.toHaveBeenCalled();
  await picker.click();
  await page.getByRole('menuitemradio', { name: remote.name }).click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'switch', id: remote.id });
  await expect.element(page.getByRole('alert')).toHaveTextContent(resources.en.translation.sources.unavailable);
  await expect.element(picker).toHaveTextContent(local.name);
});

it('adds a Cloudflare D1 SQLite Database connection from the keyboard, keeps Local SQLite active and handles a failed switch', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const pending = Promise.withResolvers<SourceStatus>();
  const execute = vi.spyOn(client.sources, 'execute')
    .mockResolvedValueOnce({ ...status, sources: [local] })
    .mockReturnValueOnce(pending.promise)
    .mockRejectedValueOnce(new ApiError('SOURCE_UNAVAILABLE', 'private backend error'));
  await mount(path);
  await expect.element(picker).toHaveTextContent(local.name);
  await picker.hover();
  picker.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('menuitemradio', { name: local.name })).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(submenuTrigger).toHaveFocus();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(d1).toHaveFocus();
  await userEvent.keyboard('{ArrowLeft}');
  await expect.element(submenuTrigger).toHaveFocus();
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(d1).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(button('Add')).toBeDisabled();
  await page.getByLabelText(/^Name/).fill(remote.name);
  await page.getByLabelText(/^Account ID/).fill(remote.config.accountId);
  await page.getByLabelText(/^Database ID/).fill(remote.config.databaseId);
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  await expect.element(page.getByLabelText(/password/i)).not.toBeInTheDocument();
  await expect.element(button('Test connection')).toBeDisabled();
  await expect.element(button('Add')).toBeDisabled();
  await token.fill('invalid token');
  await expect.element(page.getByText(resources.en.translation.sources.auth)).not.toBeInTheDocument();
  await expect.element(button('Test connection')).toBeDisabled();
  await expect.element(button('Add')).toBeDisabled();
  await token.fill('mock-token');
  await expect.element(token).toHaveAttribute('type', 'password');
  await button('Show API token').click();
  await expect.element(token).toHaveAttribute('type', 'text');
  await button('Hide API token').click();
  await expect.element(token).toHaveAttribute('type', 'password');
  const source = { name: remote.name, from: remote.from, config: { ...remote.config, apiToken: 'mock-token' } };
  expect(execute).not.toHaveBeenCalled();
  await button('Test connection').click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'test-config', source });
  await expect.element(page.getByText('Connection successful.')).toBeVisible();
  await button('Add').click();
  await expect.element(button('Test connection')).toBeDisabled();
  await expect.element(token).toBeDisabled();
  expect(execute).toHaveBeenLastCalledWith({ action: 'add', source });
  pending.resolve(status);
  await button('Switch').click();
  expect(execute).toHaveBeenCalledTimes(3);
  await expect.element(page.getByRole('alert')).toHaveTextContent('Cannot reach the data source. Check your connection or switch sources.');
  await userEvent.keyboard('{Escape}');
  await expect.element(picker).toHaveTextContent(local.name);
  expect(execute).toHaveBeenLastCalledWith({ action: 'switch', id: remote.id });
});

it('debounces Cloudflare D1 SQLite Database credentials and loads databases before opening the list without interrupting manual entry', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const pending = Promise.withResolvers<D1Database[]>();
  const list = vi.mocked(client.sources.d1Databases).mockReturnValue(pending.promise);
  const execute = vi.spyOn(client.sources, 'execute');
  await openD1Form();
  await expect.element(listDatabases).toBeDisabled();
  await expect.element(refreshDatabases).toBeDisabled();
  await databaseId.fill('manual-id');
  await token.fill('bad token');
  await expect.element(listDatabases).toBeDisabled();
  await expect.element(refreshDatabases).toBeDisabled();
  await databaseId.click();
  await userEvent.keyboard('{ArrowDown}');
  await token.fill('partial-token');
  await token.fill('mock-token');
  expect(list).not.toHaveBeenCalled();
  await expect.element(loadingDatabases).toHaveAttribute('aria-busy', 'true');
  await expect.element(loadingDatabases).toBeDisabled();
  await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
  expect(list).toHaveBeenCalledExactlyOnceWith({ accountId: remote.config.accountId, apiToken: 'mock-token' }, expect.any(AbortSignal));
  await databaseId.click();
  await userEvent.keyboard('{End}x');
  await expect.element(databaseId).toHaveValue('manual-idx');
  await expect.element(button('Add')).toBeEnabled();
  await listDatabases.hover();
  await listDatabases.click();
  await expect.element(page.getByText(`Loading ${d1Name} list…`)).toBeVisible();
  await userEvent.keyboard('{Escape}');
  expect(list.mock.calls[0][1]?.aborted).toBe(false);
  pending.resolve([{ name: 'Long'.repeat(40), id: 'another-database' }, database]);
  await expect.element(refreshDatabases).toBeEnabled();
  await expect.element(databaseId).toHaveValue('manual-idx');
  await listDatabases.click();
  const option = page.getByRole('option', { name: /Workspace/ });
  await expect.element(option.getByText(database.id)).toBeVisible();
  const listbox = page.getByRole('listbox').element();
  expect(listbox.scrollWidth).toBeLessThanOrEqual(listbox.clientWidth);
  await option.click();
  await expect.element(databaseId).toHaveValue(database.id);
  await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
  expect(list).toHaveBeenCalledOnce();
  expect(execute).not.toHaveBeenCalled();
});

it('selects a Cloudflare D1 SQLite Database with the keyboard without submitting the form', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const list = vi.mocked(client.sources.d1Databases).mockResolvedValue([database]);
  const execute = vi.spyOn(client.sources, 'execute');
  await openD1Form();
  await token.fill('mock-token');
  await databaseId.click();
  await expect.element(databaseId).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(page.getByRole('option', { name: /Workspace/ })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(databaseId).toHaveFocus();
  await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(page.getByRole('option')).toBeVisible();
  await userEvent.keyboard('{ArrowDown}{Enter}');
  await expect.element(databaseId).toHaveValue(database.id);
  await expect.element(databaseId).toHaveFocus();
  expect(list).toHaveBeenCalledOnce();
  expect(execute).not.toHaveBeenCalled();
});

it('keeps the database list popup and title in place when loading finishes with an empty list', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const pending = Promise.withResolvers<D1Database[]>();
  vi.mocked(client.sources.d1Databases).mockReturnValue(pending.promise);
  await openD1Form();
  await token.fill('mock-token');
  await listDatabases.click();
  const loading = page.getByText(resources.en.translation.sources.loadingDatabases);
  await expect.element(loading).toBeVisible();
  const status = loading.element().closest('[role="status"]')!;
  const initial = status.getBoundingClientRect();
  const title = loading.element().getBoundingClientRect();
  pending.resolve([]);
  const empty = page.getByText(resources.en.translation.sources.noDatabases);
  await expect.element(empty).toBeVisible();
  const current = empty.element().closest('[role="status"]')!;
  expect(current.getBoundingClientRect().height).toBe(initial.height);
  expect(empty.element().getBoundingClientRect().top).toBeCloseTo(title.top, 0);
  const media = current.querySelector('[data-slot="empty-icon"]')!;
  expect(getComputedStyle(media).backgroundColor).toBe('rgba(0, 0, 0, 0)');
});

it('marks only failed Cloudflare D1 SQLite Database lookups with a tooltip and keeps manual entry available without notifications', async () => {
  vi.spyOn(client.sources, 'execute').mockRejectedValue(new ApiError('SOURCE_D1_ERROR', 'Account disabled.'));
  const pending = Promise.withResolvers<D1Database[]>();
  const list = vi.mocked(client.sources.d1Databases)
    .mockResolvedValueOnce([])
    .mockRejectedValueOnce(new ApiError('SOURCE_AUTH', 'private backend error'))
    .mockReturnValueOnce(pending.promise);
  await openD1Form();
  await token.fill('mock-token');
  await databaseId.fill('manual-id');
  await listDatabases.click();
  const empty = page.getByText(resources.en.translation.sources.noDatabases);
  await expect.element(empty).toBeVisible();
  expect(empty.element().closest('[data-slot="empty"]')?.querySelector('svg')).toBeVisible();
  await expect.element(button('Retry')).not.toBeInTheDocument();
  await expect.element(lookupWarning).not.toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  await refreshDatabases.hover();
  await refreshDatabases.click();
  await lookupWarning.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent(`Could not load the ${d1Name} list.`);
  await expect.element(page.getByText('private backend error')).not.toBeInTheDocument();
  await listDatabases.click();
  await expect.element(empty).toBeVisible();
  await expect.element(button('Retry')).not.toBeInTheDocument();
  await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  expect(list).toHaveBeenCalledTimes(2);
  await expect.element(databaseId).toHaveValue('manual-id');
  await userEvent.keyboard('{Escape}');
  refreshDatabases.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(loadingDatabases).toBeDisabled();
  await expect.element(lookupWarning).not.toBeInTheDocument();
  pending.resolve([database]);
  await listDatabases.click();
  await expect.element(page.getByRole('option', { name: /Workspace/ })).toBeVisible();
  await expect.element(lookupWarning).not.toBeInTheDocument();
  await expect.element(databaseId).toHaveValue('manual-id');
  expect(list).toHaveBeenCalledTimes(3);
  await userEvent.keyboard('{Escape}');
  await button('Test connection').click();
  await expect.element(page.getByRole('alert')).toHaveTextContent('Connection failed: Account disabled.');
});

it('clears the database lookup warning when credentials change and loads the new account without opening the list', async () => {
  const list = vi.mocked(client.sources.d1Databases)
    .mockRejectedValueOnce(new TypeError('Offline'))
    .mockResolvedValueOnce([database]);
  await openD1Form();
  await token.fill('mock-token');
  await expect.element(lookupWarning).toBeVisible();
  await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  refreshDatabases.element().focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(lookupWarning).toHaveFocus();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent(`Could not load the ${d1Name} list.`);
  await page.getByLabelText(/^Account ID/).fill('another-account');
  await expect.element(lookupWarning).not.toBeInTheDocument();
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  await expect.poll(() => list.mock.calls.length).toBe(2);
  await listDatabases.click();
  await expect.element(page.getByRole('option', { name: /Workspace/ })).toBeVisible();
  expect(list).toHaveBeenLastCalledWith({ accountId: 'another-account', apiToken: 'mock-token' }, expect.any(AbortSignal));
});

it('discards pending database list responses when credentials change or the dialog closes', async () => {
  const pending = Promise.withResolvers<D1Database[]>();
  const list = vi.mocked(client.sources.d1Databases)
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce([database])
    .mockReturnValue(Promise.withResolvers<D1Database[]>().promise);
  await openD1Form();
  await token.fill('old-token');
  await expect.element(loadingDatabases).toBeDisabled();
  await token.fill('new-token');
  expect(list.mock.calls[0][1]?.aborted).toBe(true);
  await listDatabases.click();
  await expect.element(page.getByRole('option', { name: /Workspace/ })).toBeVisible();
  expect(list).toHaveBeenLastCalledWith({ accountId: remote.config.accountId, apiToken: 'new-token' }, expect.any(AbortSignal));
  pending.resolve([{ name: 'Old database', id: 'old-id' }]);
  await expect.element(page.getByText('Old database')).not.toBeInTheDocument();
  await page.getByLabelText(/^Account ID/).fill('');
  await expect.element(refreshDatabases).toBeDisabled();
  await expect.element(listDatabases).toBeDisabled();
  await page.getByLabelText(/^Account ID/).fill('new-account');
  await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
  await expect.element(loadingDatabases).toBeDisabled();
  expect(list).toHaveBeenLastCalledWith({ accountId: 'new-account', apiToken: 'new-token' }, expect.any(AbortSignal));
  await listDatabases.click();
  await expect.element(page.getByText(`Loading ${d1Name} list…`)).toBeVisible();
  await expect.element(page.getByRole('option')).not.toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(list.mock.calls[2][1]?.aborted).toBe(false);
  await userEvent.keyboard('{Escape}');
  await expect.poll(() => list.mock.calls[2][1]?.aborted).toBe(true);
});

it('requires both IDs and lets Cloudflare D1 SQLite Database check their format on connection', async () => {
  mockSettings();
  const execute = vi.spyOn(client.sources, 'execute').mockRejectedValue(new ApiError('SOURCE_D1_ERROR', 'Database not found.'));
  await mount(path);
  await button('Manage data sources').click();
  await button('Add data source').click();
  await button(d1Name).click();
  await expect.element(d1Title).toBeVisible();
  await page.getByLabelText(/^Name/).fill('Cloud');
  await token.fill('mock-token');
  await page.getByLabelText(/^Account ID/).fill('account');
  await page.getByLabelText(/^Database ID/).fill(' ');
  await expect.element(button('Test connection')).toBeDisabled();
  await expect.element(button('Add')).toBeDisabled();
  await page.getByLabelText(/^Database ID/).fill('database');
  await expect.element(button('Add')).toBeEnabled();
  expect(execute).not.toHaveBeenCalled();
  await button('Test connection').click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({
    action: 'test-config',
    source: { name: 'Cloud', from: 'cloudflare-d1', config: { accountId: 'account', databaseId: 'database', apiToken: 'mock-token' } },
  });
  await expect.element(page.getByRole('alert')).toHaveTextContent('Connection failed: Database not found.');
  await expect.element(page.getByLabelText(/^Database ID/)).toHaveValue('database');
  await expect.element(button('Test connection')).toBeEnabled();
  execute.mockRejectedValueOnce(new ApiError('SOURCE_D1_OVERLOADED', 'Provider error'));
  await button('Add').click();
  await expect.element(page.getByRole('alert')).toHaveTextContent(`Could not add the data source: The ${d1Name} is busy. Try again later.`);
  await button('Test connection').click();
  await expect.element(page.getByRole('alert')).toHaveTextContent('Connection failed: Database not found.');
});

it('sends one add request per attempt and preserves the form for a retry', async () => {
  mockLanguages(['zh-Hans']);
  mockSettings();
  const execute = vi.spyOn(client.sources, 'execute')
    .mockRejectedValueOnce(new ApiError('SOURCE_AUTH', 'private backend error'))
    .mockResolvedValueOnce(status);
  const { sources } = resources['zh-Hans'].translation;
  await mount(path);
  await button(sources.manage).click();
  await button(sources.addSource).click();
  await button(d1Name).click();
  await page.getByLabelText(/^名称/).fill(remote.name);
  await page.getByLabelText(/^Account ID/).fill(remote.config.accountId);
  await page.getByLabelText(/^Database ID/).fill(remote.config.databaseId);
  await token.fill('wrong-token');
  expect(execute).not.toHaveBeenCalled();
  await button(sources.add).click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({
    action: 'add',
    source: { name: remote.name, from: remote.from, config: { ...remote.config, apiToken: 'wrong-token' } },
  });
  await expect.element(page.getByRole('alert')).toHaveTextContent('添加失败：API Token 无效或权限不足。');
  await expect.element(token).toHaveValue('wrong-token');
  await token.fill('new-token');
  await button(sources.add).click();
  expect(execute).toHaveBeenCalledTimes(2);
  expect(execute).toHaveBeenLastCalledWith({
    action: 'add',
    source: { name: remote.name, from: remote.from, config: { ...remote.config, apiToken: 'new-token' } },
  });
  await expect.element(page.getByText(sources.added)).toBeVisible();
  await expect.element(page.getByRole('heading', { name: sources.manage })).toBeVisible();
});

it.each([
  ['SOURCE_D1_ROUTE', `无法定位 ${d1Name}，请检查 Account ID 和 Database ID。`],
  ['SOURCE_D1_NOT_FOUND', `未找到 ${d1Name}，请检查 Database ID 和所属账户。`],
  ['SOURCE_D1_LIMIT', `当前账户的 ${d1Name} 数量已达上限。`],
  ['SOURCE_D1_OVERLOADED', `${d1Name} 繁忙，请稍后重试。`],
  ['SOURCE_D1_ERROR', 'Database is temporarily read-only.'],
])('shows the localized or original Cloudflare D1 SQLite Database error for %s', async (code, reason) => {
  mockLanguages(['zh-Hans']);
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  vi.spyOn(client.sources, 'execute').mockRejectedValue(new ApiError(code, 'Database is temporarily read-only.'));
  const { sources } = resources['zh-Hans'].translation;
  await mount(path);
  await button(sources.manage).click();
  await sourceAction(remote.name, sources.test).click();
  await expect.element(page.getByRole('alert')).toHaveTextContent(`连接失败：${reason}`);
});

it.each([new ApiError('UNKNOWN', 'private backend error'), new TypeError('private network error')])('hides unexpected errors when testing a saved Cloudflare D1 SQLite Database connection (%s)', async (error) => {
  mockLanguages(['zh-Hans']);
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const execute = vi.spyOn(client.sources, 'execute').mockRejectedValueOnce(error).mockResolvedValueOnce(status);
  const { sources } = resources['zh-Hans'].translation;
  await mount(path);
  await button(sources.manage).click();
  await sourceAction(remote.name, sources.test).click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'test', id: remote.id });
  await expect.element(page.getByRole('alert')).toHaveTextContent(`连接失败：${sources.unavailable}`);
  await expect.element(page.getByRole('alert')).not.toHaveTextContent('private');
  await sourceAction(remote.name, sources.test).click();
  await expect.element(page.getByText('连接成功。')).toBeVisible();
  expect(execute).toHaveBeenCalledTimes(2);
});

it('aligns database IDs, actions and source switching even when names are truncated', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const extra = {
    ...remote,
    id: '0c323e8e-20ed-46a1-a853-bdb43f676b94',
    name: 'Production cluster '.repeat(4).trim(),
    config: { ...remote.config, databaseId: '9b6222aa-75d4-43be-8432-571a59e6e503' },
  };
  vi.mocked(client.sources.list).mockResolvedValue({ ...status, active: extra.id, sources: [local, remote, extra] });
  await mount(path);
  await button('Manage data sources').click();
  const dialog = page.getByRole('dialog', { name: 'Manage data sources' });
  await expect.element(dialog.getByText(extra.name, { exact: true })).toBeVisible();
  const rows = dialog.getByRole('listitem').all().map((row) => row.element());
  expect(rows).toHaveLength(3);
  expect(new Set(rows.map((row) => row.clientHeight)).size).toBe(1);
  expect(rows[0].clientHeight).toBeLessThanOrEqual(40);
  await expect.element(dialog.getByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  for (const action of ['Edit', 'Test connection']) {
    const controls = dialog.getByRole('button', { name: action, exact: true }).all();
    expect(new Set(controls.map((control) => control.element().getBoundingClientRect().left)).size).toBe(1);
  }
  for (const action of ['Test connection', 'Edit', 'Remove', 'Switch']) {
    await expect.element(sourceAction(remote.name, action)).toBeVisible();
  }
  const switchSource = sourceAction(remote.name, 'Switch');
  const active = sourceAction(extra.name, 'Active');
  const switches = [sourceAction(local.name, 'Switch'), switchSource, active];
  expect(new Set(switches.map((control) => control.element().getBoundingClientRect().left)).size).toBe(1);
  for (const control of switches) {
    expect(control.element().textContent).toBe('');
    expect(control.element().querySelector('svg')).not.toBeNull();
  }
  const activeIcon = active.element().querySelector('svg')!;
  expect(activeIcon.isEqualNode(switchSource.element().querySelector('svg'))).toBe(false);
  await expect.element(switchSource).toHaveAccessibleDescription(remote.name);
  await expect.element(active).toHaveAccessibleDescription(extra.name);
  await expect.element(active).toBeDisabled();
  const ids = ['foundry.db', '3f676b91', '59e6e503'].map((id) => dialog.getByText(id, { exact: true }));
  expect(new Set(ids.map((id) => id.element().getBoundingClientRect().left)).size).toBe(1);
  const edit = sourceAction(remote.name, 'Edit').element().getBoundingClientRect();
  expect(switchSource.element().getBoundingClientRect().left).toBeGreaterThan(edit.right);
  expect(rows[2]).toHaveAttribute('aria-current', 'true');
  await expect.element(sourceAction(extra.name, 'Switch')).not.toBeInTheDocument();
  for (const row of rows) {
    expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth);
    const actions = row.querySelector<HTMLElement>('[data-slot="item-actions"]')!;
    const buttons = [...actions.querySelectorAll('button')].map((action) => action.getBoundingClientRect());
    expect(Math.max(...buttons.map((rect) => rect.top))).toBeLessThan(Math.min(...buttons.map((rect) => rect.bottom)));
  }
  const title = dialog.getByText(extra.name, { exact: true }).element();
  expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
  expect(title.scrollHeight).toBeLessThanOrEqual(title.clientHeight);
  for (const id of ids) {
    expect(id.element()).toHaveClass('font-mono');
    expect(id.element().scrollWidth).toBeLessThanOrEqual(id.element().clientWidth);
  }
  const tooltip = page.getByRole('tooltip');
  await switchSource.hover();
  await expect.element(tooltip).toHaveTextContent('Switch');
  await ids[2].hover();
  await expect.element(tooltip.getByText(d1Name, { exact: true })).toBeVisible();
  await expect.element(tooltip.getByText(extra.config.databaseId, { exact: true })).toBeVisible();
  sourceAction(local.name, 'Switch').element().focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(ids[1]).toHaveFocus();
  await expect.element(tooltip.getByText(d1Name, { exact: true })).toBeVisible();
  await expect.element(tooltip.getByText(remote.config.databaseId, { exact: true })).toBeVisible();
});

it('shows the full source name on hover and keyboard focus only when truncated', async () => {
  mockSettings();
  const long = { ...remote, name: 'CF'.repeat(36) };
  vi.mocked(client.sources.list).mockResolvedValue({ ...status, sources: [local, long] });
  await mount(path);
  await button('Manage data sources').click();
  const dialog = page.getByRole('dialog', { name: 'Manage data sources' });
  const shortTitle = dialog.getByText(local.name, { exact: true });
  const longTitle = dialog.getByText(long.name, { exact: true });
  const tooltip = page.getByRole('tooltip');
  await expect.element(longTitle).toHaveAttribute('tabindex', '0');
  await shortTitle.hover();
  await expect.element(tooltip).not.toBeInTheDocument();
  await expect.element(shortTitle).not.toHaveAttribute('title');
  expect(shortTitle.element().tabIndex).toBe(-1);
  await longTitle.hover();
  await expect.element(tooltip).toHaveTextContent(long.name);
  await dialog.getByRole('heading').hover();
  await expect.element(tooltip).not.toBeInTheDocument();
  sourceAction(local.name, 'Active').element().focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(longTitle).toHaveFocus();
  await expect.element(tooltip).toHaveTextContent(long.name);
});

it('locks source actions while testing the chosen Cloudflare D1 SQLite Database connection', async () => {
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const pending = Promise.withResolvers<SourceStatus>();
  const execute = vi.spyOn(client.sources, 'execute').mockReturnValueOnce(pending.promise);
  await mount(path);
  await button('Manage data sources').click();
  await button('Add data source').click();
  const test = sourceAction(remote.name, 'Test connection');
  await test.click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'test', id: remote.id });
  for (const action of ['Test connection', 'Edit', 'Remove', 'Switch']) {
    await expect.element(sourceAction(remote.name, action)).toBeDisabled();
  }
  await expect.element(sourceAction(local.name, 'Test connection')).toBeDisabled();
  await expect.element(sourceAction(local.name, 'Edit')).toBeDisabled();
  await expect.element(button('Add data source')).toBeDisabled();
  await expect.element(button(d1Name)).toBeDisabled();
  pending.resolve(status);
  await expect.element(button('Switch')).toBeEnabled();
  await expect.element(button(d1Name)).toBeEnabled();
  await expect.element(test).toBeEnabled();
  await userEvent.keyboard('{Escape}');
  await expect.element(picker).toHaveTextContent(local.name);
});

it('tests Local SQLite from its row without switching away from the remote source', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const current = { ...status, active: remote.id };
  vi.mocked(client.sources.list).mockResolvedValue(current);
  const pending = Promise.withResolvers<SourceStatus>();
  const execute = vi.spyOn(client.sources, 'execute').mockReturnValueOnce(pending.promise);
  await mount(path);
  await button('Manage data sources').click();
  const test = sourceAction(local.name, 'Test connection');
  await test.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('Test connection');
  test.element().focus();
  await userEvent.keyboard('{Enter}');
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'test', id: local.id });
  await expect.element(test).toBeDisabled();
  await expect.element(sourceAction(local.name, 'Switch')).toBeDisabled();
  pending.resolve(current);
  await expect.element(page.getByText('Connection successful.')).toBeVisible();
  await expect.element(test).toBeEnabled();
  await expect.element(sourceAction(remote.name, 'Active')).toBeDisabled();
  await userEvent.keyboard('{Escape}');
  await expect.element(picker).toHaveTextContent(remote.name);
});

it.each([
  ['SOURCE_UNAVAILABLE', 'localUnavailable'],
  ['SOURCE_SCHEMA', 'localSchema'],
] as const)('shows a local error for %s and preserves the unsaved name on retry', async (code, message) => {
  mockLanguages(['zh-Hans']);
  mockSettings();
  const { sources, providers } = resources['zh-Hans'].translation;
  const execute = vi.spyOn(client.sources, 'execute')
    .mockRejectedValueOnce(new ApiError(code, '/private/foundry.db'))
    .mockResolvedValueOnce(status);
  await mount(path);
  await button(sources.manage).click();
  await sourceAction(local.name, sources.edit).click();
  const name = page.getByLabelText(/^名称/);
  const test = button(sources.test);
  await name.fill('Personal');
  await test.click();
  await expect.element(page.getByRole('alert')).toHaveTextContent(`连接失败：${sources[message]}`);
  await expect.element(name).toHaveValue('Personal');
  await test.click();
  await expect.element(page.getByText(sources.tested)).toBeVisible();
  await expect.element(name).toHaveValue('Personal');
  expect(execute.mock.calls).toEqual([[{ action: 'test', id: local.id }], [{ action: 'test', id: local.id }]]);
  await button(providers.cancel).click();
  await expect.element(sourceAction(local.name, sources.test)).toBeEnabled();
  expect(client.sources.d1Databases).not.toHaveBeenCalled();
});

it('only allows renaming Local SQLite and keeps the source type in the configuration title', async () => {
  mockSettings();
  const name = 'Personal';
  const execute = vi.spyOn(client.sources, 'execute').mockResolvedValue({ ...status, sources: [{ ...local, name }] });
  await mount(path);
  await button('Manage data sources').click();
  for (const action of ['Remove', 'Switch']) {
    await expect.element(sourceAction(local.name, action)).not.toBeInTheDocument();
  }
  const edit = sourceAction(local.name, 'Edit');
  const active = sourceAction(local.name, 'Active');
  await expect.element(active).toBeDisabled();
  edit.element().focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(active).toHaveFocus();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('Active');
  await userEvent.keyboard('{Enter}');
  expect(execute).not.toHaveBeenCalled();
  await expect.element(edit).toHaveAccessibleDescription(local.name);
  await edit.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('Edit');
  edit.element().focus();
  await userEvent.keyboard('{Enter}');
  const title = page.getByRole('heading', { name: 'Configure Local SQLite', exact: true });
  await expect.element(title).toBeVisible();
  await expect.element(button(resources.en.translation.sources.configInfo)).not.toBeInTheDocument();
  await expect.element(page.getByLabelText(/^(Account ID|Database ID|API Token)/)).not.toBeInTheDocument();
  await page.getByLabelText(/^Name/).fill(name);
  await button('Save').click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'edit', id: local.id, changes: { name } });
  await sourceAction(name, 'Edit').click();
  await expect.element(title).toBeVisible();
  await expect.element(page.getByLabelText(/^Name/)).toHaveValue(name);
  expect(client.sources.get).not.toHaveBeenCalled();
});

it('loads a masked token only for the selected connection and reads it again after cancel', async () => {
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const get = vi.mocked(client.sources.get)
    .mockRejectedValueOnce(new ApiError('INVALID_SOURCE', 'private backend error'))
    .mockResolvedValueOnce(detail)
    .mockResolvedValueOnce({ ...detail, config: { ...detail.config, apiToken: 'latest-token' } });
  const execute = vi.spyOn(client.sources, 'execute');
  await mount(path);
  await button('Manage data sources').click();
  const edit = sourceAction(remote.name, 'Edit');
  await expect.element(edit).toBeVisible();
  expect(get).not.toHaveBeenCalled();
  await edit.click();
  await expect.element(page.getByRole('alert')).toHaveTextContent(resources.en.translation.sources.loadFailed);
  await expect.element(d1Title).not.toBeInTheDocument();
  expect(get).toHaveBeenCalledExactlyOnceWith(remote.id);
  await edit.click();
  await expect.element(token).toHaveAttribute('type', 'password');
  await expect.element(token).toHaveValue(detail.config.apiToken);
  await button('Show API token').click();
  await expect.element(token).toHaveAttribute('type', 'text');
  await token.fill('discard-me');
  await button('Cancel').click();
  await edit.click();
  await expect.element(token).toHaveAttribute('type', 'password');
  await expect.element(token).toHaveValue('latest-token');
  expect(get).toHaveBeenCalledTimes(3);
  expect(execute).not.toHaveBeenCalled();
});

it('tests all four edited fields and saves the latest values without switching the active source', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const name = 'Team';
  const accountId = 'b'.repeat(32);
  const apiToken = 'replacement-token';
  const target = { id: '0c323e8e-20ed-46a1-a853-bdb43f676b95', name: 'Production' };
  const list = vi.mocked(client.sources.d1Databases).mockResolvedValue([target]);
  const updated = { ...remote, name, config: { accountId, databaseId: target.id } };
  const execute = vi.spyOn(client.sources, 'execute')
    .mockResolvedValueOnce(status)
    .mockRejectedValueOnce(new ApiError('SOURCE_D1_ERROR', 'Database not found.'))
    .mockResolvedValueOnce({ ...status, sources: [local, updated] });
  await mount(path);
  await button('Manage data sources').click();
  await sourceAction(remote.name, 'Edit').click();
  const account = page.getByLabelText(/^Account ID/);
  const test = button('Test connection');
  const save = button('Save');
  await expect.element(account).toHaveValue(remote.config.accountId);
  await expect.element(databaseId).toHaveValue(remote.config.databaseId);
  await expect.element(token).toHaveValue(detail.config.apiToken);
  await expect.element(refreshDatabases).toBeEnabled();
  await expect.poll(() => list.mock.calls.length).toBe(1);
  expect(list).toHaveBeenCalledWith({ accountId: remote.config.accountId, apiToken: detail.config.apiToken }, expect.any(AbortSignal));
  for (const [field, value] of [[account, detail.config.accountId], [databaseId, detail.config.databaseId], [token, detail.config.apiToken]] as const) {
    await field.fill('');
    await expect.element(test).toBeDisabled();
    await expect.element(save).toBeDisabled();
    await field.fill(value);
  }
  await page.getByLabelText(/^Name/).fill(name);
  await account.fill(accountId);
  await token.fill(apiToken);
  await listDatabases.click();
  await page.getByRole('option', { name: /Production/ }).click();
  expect(list).toHaveBeenLastCalledWith({ accountId, apiToken }, expect.any(AbortSignal));
  await expect.element(databaseId).toHaveValue(target.id);
  await test.click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({
    action: 'test-config',
    source: { name, from: remote.from, config: { accountId, databaseId: target.id, apiToken } },
  });
  await databaseId.fill('different-id');
  await save.click();
  expect(execute).toHaveBeenLastCalledWith({ action: 'edit', id: remote.id, changes: { name, accountId, databaseId: 'different-id', apiToken } });
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not save the connection: Database not found.');
  await expect.element(databaseId).toHaveValue('different-id');
  await expect.element(token).toHaveValue(apiToken);
  await databaseId.fill(target.id);
  await save.click();
  expect(execute).toHaveBeenLastCalledWith({ action: 'edit', id: remote.id, changes: { name, accountId, databaseId: target.id, apiToken } });
  await expect.element(sourceAction(name, 'Switch')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(picker).toHaveTextContent(local.name);
});

it('omits unchanged credentials on rename and lets the user replace the token after an authorization error', async () => {
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const name = 'Team';
  const renamed = { ...status, sources: [local, { ...remote, name }] };
  vi.mocked(client.sources.get).mockResolvedValueOnce(detail).mockResolvedValue({ ...detail, name });
  const execute = vi.spyOn(client.sources, 'execute')
    .mockResolvedValue(renamed)
    .mockResolvedValueOnce(renamed)
    .mockRejectedValueOnce(new ApiError('SOURCE_AUTH', 'private backend error'));
  await mount(path);
  await button('Manage data sources').click();
  await expect.element(page.getByRole('dialog').getByText(local.name, { exact: true })).toBeVisible();
  await sourceAction(remote.name, 'Edit').click();
  await expect.element(d1Title).toBeVisible();
  await expect.element(token).toHaveValue(detail.config.apiToken);
  await page.getByLabelText(/^Name/).fill(name);
  await button('Save').click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'edit', id: remote.id, changes: { name } });
  await sourceAction(name, 'Edit').click();
  await token.fill('invalid-token');
  await button('Save').click();
  await expect.element(page.getByRole('alert')).toHaveTextContent(`Could not save the connection: ${resources.en.translation.sources.auth}`);
  await expect.element(token).toHaveAttribute('type', 'password');
  await token.fill('new-token');
  await button('Save').click();
  expect(execute).toHaveBeenLastCalledWith({ action: 'edit', id: remote.id, changes: { name, apiToken: 'new-token' } });
  await expect.element(sourceAction(name, 'Edit')).toBeVisible();
});

it('confirms removal beside the source and keeps the management list open for cancellation and retry', async () => {
  mockSettings();
  vi.mocked(client.sources.list).mockResolvedValue(status);
  const pending = Promise.withResolvers<SourceStatus>();
  const execute = vi.spyOn(client.sources, 'execute')
    .mockRejectedValueOnce(new ApiError('SOURCE_SAVE', 'private backend error'))
    .mockReturnValueOnce(pending.promise);
  await mount(path);
  await button('Manage data sources').click();
  const heading = page.getByRole('heading', { name: 'Manage data sources' });
  const trigger = sourceAction(remote.name, 'Remove');
  const confirmation = page.getByRole('dialog', { name: 'Remove “Shared” from this device?', exact: true });
  await trigger.click();
  await expect.element(confirmation).toBeVisible();
  await expect.element(confirmation).not.toHaveAttribute('aria-modal', 'true');
  await expect.element(heading).toBeVisible();
  await expect.element(trigger).toBeVisible();
  const cancel = confirmation.getByRole('button', { name: 'Cancel' });
  await cancel.click();
  await expect.element(confirmation).not.toBeInTheDocument();
  trigger.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(confirmation).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(confirmation).not.toBeInTheDocument();
  await expect.element(heading).toBeVisible();
  expect(execute).not.toHaveBeenCalled();
  await trigger.click();
  const confirm = confirmation.getByRole('button', { name: 'Remove', exact: true });
  await confirm.click();
  expect(execute).toHaveBeenCalledExactlyOnceWith({ action: 'remove', id: remote.id });
  await expect.element(page.getByRole('alert')).toHaveTextContent(resources.en.translation.sources.saveError);
  await expect.element(confirm).toBeEnabled();
  await confirm.click();
  await expect.element(confirm).toBeDisabled();
  await expect.element(cancel).toBeDisabled();
  pending.resolve({ ...status, sources: [local] });
  await expect.element(confirmation).not.toBeInTheDocument();
  await expect.element(heading).toBeVisible();
  await expect.element(page.getByRole('listitem', { name: remote.name })).not.toBeInTheDocument();
  expect(execute).toHaveBeenCalledTimes(2);
});

it('wraps long source names in the removal popover at the minimum window width', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const name = 'CF'.repeat(40);
  vi.mocked(client.sources.list).mockResolvedValue({ ...status, sources: [local, { ...remote, name }] });
  await mount(path);
  await button('Manage data sources').click();
  await sourceAction(name, 'Remove').click();
  const title = `Remove “${name}” from this device?`;
  const confirmation = page.getByRole('dialog', { name: title, exact: true });
  await expect.element(confirmation.getByText(title, { exact: true })).toBeVisible();
  const popup = confirmation.element();
  expect(popup.scrollWidth).toBeLessThanOrEqual(popup.clientWidth);
});

it('keeps source management accessible when Cloudflare D1 SQLite Database cannot load settings', async () => {
  vi.mocked(client.sources.list).mockResolvedValue({ ...status, active: remote.id, problem: 'SOURCE_UNAVAILABLE' });
  vi.spyOn(client.settings, 'list').mockRejectedValue(new ApiError('SOURCE_UNAVAILABLE', 'private backend error'));
  await mount(path);
  await expect.element(button('Retry')).toBeVisible();
  await expect.element(picker).toHaveTextContent('Shared');
  await button('Manage data sources').click();
  await expect.element(sourceAction(local.name, 'Switch')).toBeEnabled();
  await expect.element(sourceAction(remote.name, 'Test connection')).toBeVisible();
  await expect.element(sourceAction(remote.name, 'Edit')).toBeVisible();
  await expect.element(sourceAction(remote.name, 'Remove')).not.toBeInTheDocument();
  await expect.element(sourceAction(remote.name, 'Active')).toBeDisabled();
});

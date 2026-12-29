import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { detectPlatform } from '@tanstack/react-hotkeys';
import { ApiError } from '@foundry/client';
import { colorTheme, iconLimit, sitesModel, systemProxy } from '@foundry/contracts';
import { client, queryClient } from '#app/data/client';
import { minimumWindowWidth, mockSettings, mount } from '../../settings/test-utils';

const connection = {
  id: '1105eb9f-78bd-439e-b896-9adbdc936af7',
  name: 'Example',
  protocol: 'openai-chat' as const,
  baseUrl: 'https://example.com/v1',
  enabled: true,
  icon: null,
};
const summary = { ...connection, customModelCount: 1, inUse: false };
const usageTip = 'This provider is in use.';
const provider = {
  ...connection,
  website: '',
  description: '',
  hasApiKey: true,
  models: [{ modelId: 'one', name: 'one' }],
  createdAt: 1,
  updatedAt: 1,
};
const detail = { ...provider, apiKey: 'saved-key' };

function svgIcon(content: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${content}</svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

function iconInput() {
  return document.querySelector<HTMLInputElement>('[role="dialog"] input[type="file"]')!;
}

async function uploadIcon(dataUrl: string, name: string) {
  const response = await fetch(dataUrl);
  const image = await response.blob();
  await userEvent.upload(iconInput(), new File([image], name, { type: image.type }));
}

it.each([1280, minimumWindowWidth])('shows one row per provider without loading keys or remote models at %ipx', async (width) => {
  await page.viewport(width, 800);
  mockSettings();
  const icon = svgIcon('<circle cx="8" cy="8" r="6"/>');
  const second = {
    ...summary,
    id: '80da0f69-9ba7-4eac-a14c-9f3547436c58',
    name: 'Local gateway '.repeat(12).trim(),
    protocol: 'ollama' as const,
    baseUrl: `http://localhost:11434/${'long-path/'.repeat(12)}`,
    enabled: false,
    customModelCount: 0,
  };
  vi.spyOn(client.providers, 'list').mockResolvedValue([{ ...summary, icon }, second]);
  const get = vi.spyOn(client.providers, 'get').mockResolvedValue({ ...detail, ...second });
  const models = vi.spyOn(client.providers, 'models');
  const preview = vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  await mount('/agents/providers');
  const list = page.getByRole('list', { name: 'Providers' });
  await expect.element(list).toBeVisible();
  const rows = list.getByRole('listitem');
  expect(rows.elements()).toHaveLength(2);
  const first = rows.first();
  const last = rows.last();
  await expect.poll(() => first.element().querySelector('img')?.naturalWidth).toBeGreaterThan(0);
  expect(first.element().querySelector('img')?.src).toBe(icon);
  expect(last.element().querySelector('img')).toBeNull();
  await expect.element(last.getByText('LG', { exact: true })).toBeVisible();
  const name = first.getByText(summary.name, { exact: true });
  await expect.element(name).toBeVisible();
  const toggle = first.getByRole('switch', { name: 'Enable Example' });
  const remove = first.getByRole('button', { name: 'Delete Example' });
  await expect.element(toggle).toBeChecked();
  await expect.element(last.getByRole('switch')).not.toBeChecked();
  await expect.element(remove).toBeVisible();
  await expect.element(first.getByText('Enabled', { exact: true })).not.toBeInTheDocument();
  await expect.element(last.getByText('Disabled', { exact: true })).not.toBeInTheDocument();
  const url = first.getByText(summary.baseUrl, { exact: true });
  const protocol = first.getByText('OpenAI Chat Completions', { exact: true });
  const count = first.getByText('1 custom model', { exact: true });
  const longName = last.getByText(second.name, { exact: true });
  const longUrl = last.getByText(second.baseUrl, { exact: true });
  const otherProtocol = last.getByText('Ollama', { exact: true });
  const otherCount = last.getByText('0 custom models', { exact: true });
  for (const field of [url, protocol, count, longName, longUrl, otherProtocol, otherCount]) {
    await expect.element(field).toBeVisible();
  }
  const urlBox = url.element().getBoundingClientRect();
  const protocolBox = protocol.element().getBoundingClientRect();
  const countBox = count.element().getBoundingClientRect();
  expect(urlBox.top).toBeGreaterThanOrEqual(name.element().getBoundingClientRect().bottom);
  expect(urlBox.right).toBeLessThanOrEqual(protocolBox.left);
  expect(longName.element().getBoundingClientRect().right).toBeLessThanOrEqual(protocolBox.left);
  expect(longUrl.element().getBoundingClientRect().right).toBeLessThanOrEqual(protocolBox.left);
  expect(otherProtocol.element().getBoundingClientRect().left).toBe(protocolBox.left);
  expect(otherCount.element().getBoundingClientRect().left).toBe(countBox.left);
  expect(protocolBox.right).toBeLessThanOrEqual(countBox.left);
  expect(protocolBox.top + protocolBox.height / 2).toBe(countBox.top + countBox.height / 2);
  expect(first.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(last.element().getBoundingClientRect().top);
  expect(list.element().scrollWidth).toBeLessThanOrEqual(list.element().clientWidth);
  expect(get).not.toHaveBeenCalled();
  expect(models).not.toHaveBeenCalled();
  expect(preview).not.toHaveBeenCalled();
  const edit = first.getByRole('button', { name: /^Example/ });
  const content = edit.element().getBoundingClientRect();
  const switchBox = toggle.element().getBoundingClientRect();
  const trashBox = remove.element().getBoundingClientRect();
  expect(countBox.right).toBeLessThanOrEqual(switchBox.left);
  expect(switchBox.right).toBeLessThanOrEqual(trashBox.left);
  expect(content.right).toBeLessThanOrEqual(switchBox.left);
  expect(content.bottom).toBeGreaterThan(trashBox.top);
  edit.element().focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(toggle).toHaveFocus();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('Disable Example');
  await userEvent.keyboard('{Tab}');
  await expect.element(remove).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  await expect.element(last.getByRole('button', { name: /^Local gateway/ })).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('dialog', { name: 'Edit provider' })).toBeVisible();
  expect(get).toHaveBeenCalledExactlyOnceWith(second.id);
});

it('keeps the protocol and model count side by side as the sidebar resizes', async () => {
  await page.viewport(minimumWindowWidth, 700);
  mockSettings();
  const providerName = 'Local gateway '.repeat(12).trim();
  const baseUrl = `https://example.com/${'long-path/'.repeat(12)}`;
  vi.spyOn(client.providers, 'list').mockResolvedValue([{ ...summary, name: providerName, baseUrl }]);
  await mount('/agents/providers');
  const row = page.getByRole('list', { name: 'Providers' }).getByRole('listitem');
  await expect.element(row).toBeVisible();
  const name = row.getByRole('button', { name: providerName, exact: true });
  const url = row.getByText(baseUrl);
  const protocol = row.getByText('OpenAI Chat Completions');
  const count = row.getByText('1 custom model');
  const rail = page.getByRole('separator', { name: 'Resize sidebar' });
  rail.element().focus();
  for (const [key, limit] of [['{End}', 'aria-valuemax'], ['{Home}', 'aria-valuemin']]) {
    await userEvent.keyboard(key);
    await expect.element(rail).toHaveAttribute('aria-valuenow', rail.element().getAttribute(limit)!);
    const badge = protocol.element().getBoundingClientRect();
    const models = count.element().getBoundingClientRect();
    expect(name.element().getBoundingClientRect().right).toBeLessThanOrEqual(badge.left);
    expect(url.element().getBoundingClientRect().right).toBeLessThanOrEqual(badge.left);
    expect(badge.right).toBeLessThanOrEqual(models.left);
    expect(badge.top + badge.height / 2).toBe(models.top + models.height / 2);
    expect(row.element().scrollWidth).toBeLessThanOrEqual(row.element().clientWidth);
  }
});

it('opens the editor from the row when a provider icon falls back to initials', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const icon = svgIcon('<path>');
  vi.spyOn(client.providers, 'list').mockResolvedValue([{ ...summary, icon }]);
  vi.spyOn(client.providers, 'get').mockResolvedValue(detail);
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  await mount('/agents/providers');
  const row = page.getByRole('list', { name: 'Providers' }).getByRole('listitem');
  await expect.element(row.getByText('E', { exact: true })).toBeVisible();
  await row.click();
  await expect.element(page.getByRole('dialog', { name: 'Edit provider' })).toBeVisible();
});

it.each([1280, minimumWindowWidth])('explains protected actions and keeps the provider editable at %ipx', async (width) => {
  await page.viewport(width, 800);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([{ ...summary, inUse: true }]);
  vi.spyOn(client.providers, 'get').mockResolvedValue(detail);
  const change = vi.spyOn(client.providers, 'setEnabled');
  const remove = vi.spyOn(client.providers, 'delete');
  await mount('/agents/providers');
  const toggle = page.getByRole('switch', { name: 'Enable Example' });
  const trash = page.getByRole('button', { name: 'Delete Example' });
  const edit = page.getByRole('button', { name: /^Example/ });
  await expect.element(toggle).toBeChecked();
  await expect.element(toggle).toBeDisabled();
  await expect.element(trash).toBeDisabled();
  edit.element().focus();
  for (const control of [toggle, trash]) {
    await userEvent.keyboard('{Tab}');
    await expect.element(control).toHaveFocus();
    await expect.element(page.getByRole('tooltip')).toHaveTextContent(usageTip);
    await userEvent.keyboard(' ');
  }
  await expect.element(toggle).toBeChecked();
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  expect(change).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
  await edit.click();
  await expect.element(page.getByRole('dialog', { name: 'Edit provider' })).toBeVisible();
});

it('closes an open deletion prompt when Sites starts using the provider and unlocks it on reset', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  const list = vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  const remove = vi.spyOn(client.providers, 'delete');
  await mount('/agents/providers');
  const toggle = page.getByRole('switch');
  const trash = page.getByRole('button', { name: 'Delete Example' });
  await trash.click();
  await expect.element(page.getByRole('dialog')).toBeVisible();
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  list.mockResolvedValue([{ ...summary, inUse: true }]);
  refresh({ type: 'settings.changed', key: sitesModel });
  await expect.element(trash).toBeDisabled();
  await expect.element(toggle).toBeDisabled();
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  await toggle.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent(usageTip);
  await trash.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent(usageTip);
  list.mockResolvedValue([summary]);
  refresh({ type: 'settings.changed', key: sitesModel });
  await expect.element(toggle).toBeEnabled();
  await expect.element(trash).toBeEnabled();
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  expect(remove).not.toHaveBeenCalled();
});

it('preserves unsaved edits while restoring the editor after a resize', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const refresh = Promise.withResolvers<typeof detail>();
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  vi.spyOn(client.providers, 'get').mockResolvedValueOnce(detail).mockReturnValue(refresh.promise);
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  await mount('/agents/providers');
  await page.getByRole('button', { name: /^Example/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const name = dialog.getByRole('textbox', { name: /^Name/ });
  await name.fill('Draft');
  await page.viewport(minimumWindowWidth - 1, 600);
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.poll(() => queryClient.getQueryData(['providers', detail.id])).toBeUndefined();
  await page.viewport(minimumWindowWidth, 600);
  await expect.element(name).toHaveValue('Draft');
  refresh.resolve(detail);
  await expect.poll(() => queryClient.isFetching()).toBe(0);
  await expect.element(name).toHaveValue('Draft');
});

it('refreshes a stale provider list after a usage conflict', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValueOnce([summary]).mockResolvedValue([{ ...summary, inUse: true }]);
  vi.spyOn(client.providers, 'setEnabled').mockRejectedValue(new ApiError('PROVIDER_IN_USE', 'In use'));
  await mount('/agents/providers');
  const toggle = page.getByRole('switch');
  await toggle.click();
  await expect.element(toggle).toBeChecked();
  await expect.element(toggle).toBeDisabled();
  await expect.element(page.getByRole('button', { name: 'Delete Example' })).toBeDisabled();
  await expect.element(page.getByRole('alert')).toHaveTextContent(usageTip);
});

it('keeps the draft and refreshes a stale enabled flag when another window starts using the provider', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  vi.spyOn(client.providers, 'list')
    .mockResolvedValueOnce([{ ...summary, enabled: false }])
    .mockResolvedValue([{ ...summary, inUse: true }]);
  const get = vi.spyOn(client.providers, 'get').mockResolvedValueOnce({ ...detail, enabled: false }).mockResolvedValue(detail);
  const update = vi.spyOn(client.providers, 'update')
    .mockRejectedValueOnce(new ApiError('PROVIDER_IN_USE', 'In use'))
    .mockResolvedValue(provider);
  await mount('/agents/providers');
  await page.getByText('Example', { exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const name = dialog.getByRole('textbox', { name: /^Name/ });
  const save = dialog.getByRole('button', { name: 'Save' });
  await name.fill('Renamed');
  await save.click();
  await expect.element(page.getByRole('alert')).toHaveTextContent(usageTip);
  await expect.poll(() => get.mock.calls.length).toBe(2);
  await expect.element(name).toHaveValue('Renamed');
  await save.click();
  expect(update).toHaveBeenLastCalledWith(provider.id, expect.objectContaining({ enabled: true, name: 'Renamed' }), provider.updatedAt);
  await expect.element(page.getByRole('switch')).toBeDisabled();
});

it('switches a provider independently and restores its saved state on failure', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  const get = vi.spyOn(client.providers, 'get');
  const update = vi.spyOn(client.providers, 'update');
  const pending = Promise.withResolvers<{ id: string; enabled: boolean }>();
  const change = vi.spyOn(client.providers, 'setEnabled')
    .mockReturnValueOnce(pending.promise)
    .mockRejectedValueOnce(new Error('Offline'));
  await mount('/agents/providers');
  const toggle = page.getByRole('switch', { name: 'Enable Example' });
  const tooltip = page.getByRole('tooltip');
  await toggle.hover();
  await expect.element(tooltip).toHaveTextContent('Disable Example');
  await toggle.click();
  expect(change).toHaveBeenCalledExactlyOnceWith(summary.id, false);
  await expect.element(toggle).not.toBeChecked();
  await expect.element(toggle).toBeDisabled();
  await expect.element(toggle).toHaveAttribute('aria-busy', 'true');
  const remove = page.getByRole('button', { name: 'Delete Example' });
  await expect.element(remove).toBeDisabled();
  await expect.element(tooltip).not.toBeInTheDocument();
  pending.resolve({ id: summary.id, enabled: false });
  await expect.element(remove).toBeEnabled();
  await expect.element(toggle).not.toBeChecked();
  await remove.hover();
  await toggle.hover();
  await expect.element(tooltip).toHaveTextContent('Enable Example');
  toggle.element().focus();
  await userEvent.keyboard(' ');
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not change the enabled state of Example. Try again.');
  expect(change).toHaveBeenLastCalledWith(summary.id, true);
  await expect.element(toggle).not.toBeChecked();
  await page.getByRole('region', { name: /^Notifications / }).getByRole('button', { name: 'Close' }).click();
  await remove.hover();
  await toggle.hover();
  await expect.element(tooltip).toHaveTextContent('Enable Example');
  await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  expect(get).not.toHaveBeenCalled();
  expect(update).not.toHaveBeenCalled();
});

it.each([1280, minimumWindowWidth])('confirms deletion by the row, supports cancellation and allows retry at %ipx', async (width) => {
  await page.viewport(width, 800);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  const get = vi.spyOn(client.providers, 'get');
  const remove = vi.spyOn(client.providers, 'delete')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue({ id: summary.id });
  await mount('/agents/providers');
  const trigger = page.getByRole('button', { name: 'Delete Example' });
  await trigger.click();
  const confirmation = page.getByRole('dialog', { name: 'Delete “Example”?' });
  await expect.element(confirmation).toBeVisible();
  await expect.element(confirmation).not.toHaveAttribute('aria-modal', 'true');
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect.element(confirmation).not.toBeInTheDocument();
  expect(remove).not.toHaveBeenCalled();
  trigger.element().focus();
  await userEvent.keyboard('{Enter}');
  const confirm = confirmation.getByRole('button', { name: 'Delete', exact: true });
  await confirm.click();
  await expect.element(confirmation.getByRole('alert')).toBeVisible();
  await expect.element(trigger).toBeVisible();
  expect(remove).toHaveBeenCalledExactlyOnceWith(summary.id);
  await confirm.click();
  await expect.element(page.getByRole('heading', { name: 'No providers yet' })).toBeVisible();
  await expect.element(confirmation).not.toBeInTheDocument();
  await expect.element(page.getByText('Deleted Example.', { exact: true })).toBeVisible();
  expect(remove).toHaveBeenCalledTimes(2);
  expect(get).not.toHaveBeenCalled();
});

it('keeps the draft across errors and rejects duplicate custom IDs before creating a provider', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  vi.spyOn(client.providers, 'list').mockResolvedValueOnce([]).mockResolvedValue([summary]);
  const create = vi.spyOn(client.providers, 'create').mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(provider);
  const icon = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  await mount('/agents/providers');
  await page.getByRole('button', { name: 'Add provider' }).click();
  const dialog = page.getByRole('dialog');
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  await uploadIcon(icon, 'icon.png');
  await expect.element(button('Remove icon')).toBeInTheDocument();
  await expect.element(dialog.getByRole('switch')).not.toBeInTheDocument();
  const iconRemoval = button('Remove icon');
  const name = dialog.getByRole('textbox', { name: /^Name/ });
  await name.hover();
  await expect.element(iconRemoval).toHaveStyle({ pointerEvents: 'none' });
  await name.click();
  await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
  await expect.element(iconRemoval).toHaveFocus();
  await expect.element(iconRemoval).toBeVisible();
  await name.click();
  await button('Choose icon').hover();
  await expect.element(iconRemoval).toHaveStyle({ pointerEvents: 'auto' });
  await iconRemoval.hover();
  const picker = button('Choose icon').element().getBoundingClientRect();
  const remove = iconRemoval.element().getBoundingClientRect();
  expect(picker.width).toBe(50);
  expect(picker.height).toBe(picker.width);
  expect(remove.left + remove.width / 2).toBeCloseTo(picker.right, 0);
  expect(remove.top + remove.height / 2).toBeCloseTo(picker.top, 0);
  await userEvent.upload(iconInput(), []);
  expect(button('Choose icon').element().querySelector('img')?.src).toBe(icon);
  await dialog.getByRole('textbox', { name: /^Name/ }).fill(provider.name);
  await dialog.getByRole('textbox', { name: /^Base URL/ }).fill(provider.baseUrl);
  const modelId = page.getByRole('textbox', { name: /^Model ID/ });
  await button('Add model').click();
  await expect.element(modelId).toHaveFocus();
  await modelId.fill('one');
  await userEvent.keyboard('{Escape}');
  await button('Add model').click();
  await modelId.fill(' one ');
  await page.getByRole('textbox', { name: 'Model name' }).fill('Duplicate');
  await userEvent.keyboard('{Escape}');
  await button('Add').click();
  await expect.element(modelId).toHaveFocus();
  await expect.element(modelId).toHaveAccessibleDescription('Each custom model needs a unique ID.');
  expect(create).not.toHaveBeenCalled();
  await userEvent.keyboard('{Escape}');
  await button('Remove Duplicate').click();
  await button('Add model').click();
  await modelId.fill('  ');
  await userEvent.keyboard('{Escape}');
  await button('Add').click();
  const notifications = page.getByRole('region', { name: /^Notifications / });
  const error = notifications.getByText('Could not save the provider. Try again.');
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not save the provider. Try again.');
  await expect.element(name).toHaveValue(provider.name);
  await button('Add').click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(notifications.getByText('Provider added.')).toBeVisible();
  await expect.element(error).not.toBeInTheDocument();
  expect(create).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: true, icon, models: provider.models }));
  await expect.element(page.getByRole('button', { name: /^Example/ })).toBeVisible();
  await expect.element(page.getByRole('heading', { name: 'No providers yet' })).not.toBeInTheDocument();
});

it('opens the local file input and only saves icon removal on confirmation', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const icon = svgIcon('<rect width="16" height="16"/>');
  vi.spyOn(client.providers, 'list').mockResolvedValue([{ ...summary, icon }]);
  vi.spyOn(client.providers, 'get').mockResolvedValue({ ...detail, icon });
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  const update = vi.spyOn(client.providers, 'update').mockResolvedValue(provider);
  await mount('/agents/providers');
  const row = page.getByRole('button', { name: /^Example/ });
  await row.click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const choose = dialog.getByRole('button', { name: 'Choose icon' });
  const remove = dialog.getByRole('button', { name: 'Remove icon' });
  await expect.element(choose).toBeVisible();
  const open = vi.spyOn(iconInput(), 'click').mockImplementation(() => {});
  await choose.click();
  expect(open).toHaveBeenCalledOnce();
  await choose.hover();
  await remove.click();
  await expect.element(choose).toHaveFocus();
  await expect.element(remove).not.toBeInTheDocument();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(update).not.toHaveBeenCalled();
  await row.click();
  await expect.element(choose).toBeVisible();
  expect(choose.element().querySelector('img')?.src).toBe(icon);
  await choose.hover();
  await remove.click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  expect(update).toHaveBeenCalledExactlyOnceWith(provider.id, expect.objectContaining({ icon: null }), provider.updatedAt);
});

it('retries an editor load and keeps the draft open until the save completes', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const pending = Promise.withResolvers<typeof provider>();
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  vi.spyOn(client.providers, 'get').mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(detail);
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  const update = vi.spyOn(client.providers, 'update').mockReturnValue(pending.promise);
  await mount('/agents/providers');
  await page.getByRole('button', { name: /^Example/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  await expect.element(dialog.getByRole('alert')).toHaveTextContent('Could not load providers.');
  await dialog.getByRole('button', { name: 'Retry' }).click();
  const name = dialog.getByRole('textbox', { name: /^Name/ });
  await name.fill('Updated');
  await expect.poll(() => dialog.element().getBoundingClientRect().width).toBe(640);
  const protocol = dialog.getByRole('combobox', { name: /^API protocol/ });
  const nameBox = name.element().getBoundingClientRect();
  const protocolBox = protocol.element().getBoundingClientRect();
  expect(nameBox.bottom).toBeLessThan(protocolBox.top);
  expect(nameBox.left).toBe(protocolBox.left);
  expect(nameBox.right).toBe(protocolBox.right);
  await userEvent.click(document.querySelector('[data-slot="dialog-overlay"]')!, { position: { x: 10, y: 10 } });
  await expect.element(name).toHaveValue('Updated');
  const save = dialog.getByRole('button', { name: 'Save' });
  await save.click();
  await expect.element(save).toBeDisabled();
  await expect.element(dialog.getByLabelText('API key', { exact: true })).toBeDisabled();
  await expect.element(dialog.getByRole('button', { name: 'Show API key' })).toBeDisabled();
  await expect.element(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).toBeVisible();
  pending.resolve(provider);
  await expect.element(dialog).not.toBeInTheDocument();
  expect(update).toHaveBeenCalledExactlyOnceWith(provider.id, expect.objectContaining({ name: 'Updated' }), provider.updatedAt);
});

it('opens the protocol menu below the field and returns focus on Escape', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  await mount('/agents/providers');
  await page.getByRole('button', { name: 'Add provider' }).click();
  const protocol = page.getByRole('combobox', { name: /^API protocol/ });
  const label = 'OpenAI Chat Completions';
  await expect.element(protocol).toHaveTextContent(label);
  await protocol.click();
  const menu = page.getByRole('listbox');
  await expect.element(menu.getByRole('option', { name: label })).toHaveFocus();
  await expect.poll(() => {
    const field = protocol.element().getBoundingClientRect();
    return menu.element().getBoundingClientRect().top - field.bottom;
  }).toBeGreaterThan(0);
  await userEvent.keyboard('{Escape}');
  await expect.element(protocol).toHaveFocus();
});

it.each(['light', 'dark'] as const)('distinguishes remote models, custom models and the add action in %s mode', async (mode) => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: colorTheme, value: mode, updatedAt: 1 }]);
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  vi.spyOn(client.providers, 'get').mockResolvedValue(detail);
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({
    models: [{ modelId: 'remote', name: 'Remote' }],
    remoteAvailable: true,
  });
  await mount('/agents/providers');
  await page.getByRole('button', { name: /^Example/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const remote = dialog.getByText('Remote', { exact: true });
  await expect.element(remote).toBeVisible();
  const custom = dialog.getByRole('button', { name: 'one', exact: true });
  const action = dialog.getByRole('button', { name: 'Add model' });
  const label = getComputedStyle(remote.element().parentElement!);
  const badgeStyle = getComputedStyle(custom.element().parentElement!);
  const actionStyle = getComputedStyle(action.element());
  for (const style of [actionStyle, badgeStyle]) {
    expect(style.height).toBe(label.height);
    expect(style.fontSize).toBe(label.fontSize);
    expect(style.borderRadius).toBe(label.borderRadius);
  }
  expect(badgeStyle.backgroundColor).not.toBe(label.backgroundColor);
  expect(badgeStyle.color).not.toBe(label.color);
  expect(actionStyle.borderStyle).toBe('dashed');
  const remove = dialog.getByRole('button', { name: 'Remove one' });
  for (const button of [custom, remove]) {
    const style = getComputedStyle(button.element());
    expect(style.color).toBe(badgeStyle.color);
    expect(style.backgroundColor).toBe(badgeStyle.backgroundColor);
  }
  await remove.hover();
  const badge = custom.element().parentElement!.getBoundingClientRect();
  const target = remove.element().getBoundingClientRect();
  expect(target.width).toBe(badge.height);
  expect(target.height).toBe(badge.height);
  expect(target.right).toBe(badge.right);
  expect(getComputedStyle(remove.element()).borderRadius).toBe(label.borderRadius);
  action.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('textbox', { name: /^Model ID/ })).toHaveFocus();
});

it('keeps the editor actions visible when scrolling a long model list', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  vi.spyOn(client.providers, 'get').mockResolvedValue(detail);
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({
    models: Array.from({ length: 90 }, (_, index) => ({ modelId: `id-${index}`, name: `Remote model ${index}` })),
    remoteAvailable: true,
  });
  await mount('/agents/providers');
  await page.getByRole('button', { name: /^Example/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  await expect.element(dialog.getByText('Remote model 89')).toBeInTheDocument();
  const save = dialog.getByRole('button', { name: 'Save' }).element();
  const modelButton = dialog.getByRole('button', { name: 'Add model' }).element();
  const before = save.getBoundingClientRect();
  expect(before.bottom).toBeLessThanOrEqual(dialog.element().getBoundingClientRect().bottom);
  expect(modelButton.getBoundingClientRect().top).toBeGreaterThan(before.bottom);
  modelButton.focus();
  expect(modelButton.getBoundingClientRect().bottom).toBeLessThanOrEqual(before.top);
  expect(save.getBoundingClientRect().top).toBe(before.top);
});

it('previews an SVG and keeps it when a replacement cannot be decoded', async () => {
  await page.viewport(minimumWindowWidth, 650);
  mockSettings();
  const icon = svgIcon('<circle cx="8" cy="8" r="6"/>');
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  vi.spyOn(client.providers, 'get').mockResolvedValue(detail);
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  const update = vi.spyOn(client.providers, 'update').mockResolvedValue({ ...provider, icon });
  await mount('/agents/providers');
  await page.getByText('Example', { exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const picker = dialog.getByRole('button', { name: 'Choose icon' });
  await uploadIcon(icon, 'icon.svg');
  await expect.poll(() => picker.element().querySelector('img')?.naturalWidth).toBeGreaterThan(0);
  await uploadIcon(svgIcon('<path>'), 'invalid.svg');
  await expect.element(picker).toHaveAccessibleDescription('Choose a PNG, JPEG, WebP, GIF or SVG up to 1 MiB.');
  expect(picker.element().querySelector('img')?.src).toBe(icon);
  await dialog.getByRole('button', { name: 'Save' }).click();
  expect(update).toHaveBeenCalledWith(provider.id, expect.objectContaining({ icon }), provider.updatedAt);
});

it('shows errors under their fields and focuses the first invalid control', async () => {
  await page.viewport(minimumWindowWidth, 650);
  mockSettings();
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  await mount('/agents/providers');
  await page.getByRole('button', { name: 'Add provider' }).click();
  const dialog = page.getByRole('dialog');
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  const icon = button('Choose icon');
  const name = dialog.getByRole('textbox', { name: /^Name/ });
  const url = dialog.getByRole('textbox', { name: /^Base URL/ });
  await userEvent.upload(iconInput(), new File([new Uint8Array(iconLimit + 1)], 'large.png', { type: 'image/png' }));
  await expect.element(icon).toHaveAccessibleDescription('Choose a PNG, JPEG, WebP, GIF or SVG up to 1 MiB.');
  const protocol = dialog.getByRole('combobox', { name: /^API protocol/ });
  await expect.element(protocol).toHaveAttribute('aria-required', 'true');
  await expect.poll(() => dialog.element().getBoundingClientRect().width).toBe(640);
  const iconBox = icon.element().getBoundingClientRect();
  const nameBox = name.element().getBoundingClientRect();
  const protocolBox = protocol.element().getBoundingClientRect();
  const urlBox = url.element().getBoundingClientRect();
  expect(iconBox.bottom).toBeLessThan(nameBox.top);
  expect(iconBox.left).toBe(nameBox.left);
  expect(nameBox.bottom).toBeLessThan(protocolBox.top);
  expect(nameBox.left).toBe(protocolBox.left);
  expect(nameBox.right).toBe(protocolBox.right);
  expect(protocolBox.bottom).toBeLessThan(urlBox.top);
  expect(protocolBox.left).toBe(urlBox.left);
  expect(protocolBox.right).toBe(urlBox.right);
  await button('Add').click();
  await expect.element(name).toHaveFocus();
  await expect.element(name).toHaveAccessibleDescription('Enter a provider name.');
  await expect.element(url).toHaveAttribute('aria-invalid', 'true');
  await name.fill(provider.name);
  await expect.element(name).not.toHaveAttribute('aria-invalid');
  await url.fill(provider.baseUrl);
  await expect.element(button('Advanced settings')).not.toBeInTheDocument();
  await button('Add model').click();
  await page.getByRole('textbox', { name: 'Model name' }).fill('Custom');
  await userEvent.keyboard('{Escape}');
  await button('Add').click();
  const modelId = page.getByRole('textbox', { name: /^Model ID/ });
  await expect.element(modelId).toHaveFocus();
  await expect.element(modelId).toHaveAccessibleDescription('Each custom model needs a unique ID.');
  await modelId.fill('new-id');
  await expect.element(modelId).not.toHaveAttribute('aria-invalid');
  await userEvent.keyboard('{Escape}');
  await button('Custom').click();
  await expect.element(modelId).toHaveValue('new-id');
  const longName = 'Long model name '.repeat(8).trim();
  await page.getByRole('textbox', { name: 'Model name' }).fill(longName);
  await userEvent.keyboard('{Escape}');
  const token = button(longName);
  await url.hover();
  await token.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('new-id');
  const bounds = dialog.element().getBoundingClientRect();
  expect(button(`Remove ${longName}`).element().getBoundingClientRect().right).toBeLessThan(bounds.right);
  expect(url.element().getBoundingClientRect().left).toBeGreaterThan(bounds.left);
});

it('restarts an open draft preview when the proxy setting changes', async () => {
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const preview = vi.spyOn(client.providers, 'previewModels')
    .mockResolvedValueOnce({ models: [], remoteAvailable: false })
    .mockResolvedValue({ models: [{ modelId: 'remote', name: 'Remote' }], remoteAvailable: true });
  await mount('/agents/providers');
  await page.getByRole('button', { name: 'Add provider' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add provider' });
  await dialog.getByRole('textbox', { name: /^Base URL/ }).fill(provider.baseUrl);
  await expect.element(dialog.getByLabelText('Could not load models.')).toBeInTheDocument();
  list.mockResolvedValue([{ key: systemProxy, value: 'on', updatedAt: 1 }]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'settings.changed', key: systemProxy });
  await expect.element(dialog.getByText('Remote', { exact: true })).toBeVisible();
  expect(preview).toHaveBeenCalledTimes(2);
  expect(preview.mock.calls[1][0]).toEqual(preview.mock.calls[0][0]);
});

it('manually retries model discovery without submitting or losing custom drafts', async () => {
  await page.viewport(minimumWindowWidth, 650);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  const create = vi.spyOn(client.providers, 'create').mockResolvedValue(provider);
  const pending = Promise.withResolvers<Awaited<ReturnType<typeof client.providers.previewModels>>>();
  const preview = vi.spyOn(client.providers, 'previewModels')
    .mockResolvedValueOnce({ models: [], remoteAvailable: false })
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue({ models: [{ modelId: 'next', name: 'Next' }], remoteAvailable: true });
  await mount('/agents/providers');
  await page.getByRole('button', { name: 'Add provider' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add provider' });
  const refresh = dialog.getByRole('button', { name: 'Refresh models' });
  await expect.element(refresh).toBeDisabled();
  await dialog.getByRole('textbox', { name: /^Name/ }).fill(provider.name);
  await dialog.getByRole('textbox', { name: /^Base URL/ }).fill(provider.baseUrl);
  await expect.element(dialog.getByLabelText('Could not load models.')).toBeInTheDocument();
  await dialog.getByRole('button', { name: 'Add model' }).click();
  await page.getByRole('textbox', { name: /^Model ID/ }).fill('custom');
  await userEvent.keyboard('{Escape}');
  await refresh.click();
  expect(preview).toHaveBeenCalledTimes(2);
  expect(preview.mock.calls[1][0]).toEqual(preview.mock.calls[0][0]);
  await expect.element(dialog.getByRole('button', { name: 'Loading models…' })).toHaveAttribute('aria-busy', 'true');
  pending.resolve({ models: [{ modelId: 'remote', name: 'Remote' }], remoteAvailable: true });
  await expect.element(dialog.getByText('Remote', { exact: true })).toBeVisible();
  await expect.element(dialog.getByLabelText('Could not load models.')).not.toBeInTheDocument();
  await refresh.click();
  await expect.element(dialog.getByText('Next', { exact: true })).toBeVisible();
  await expect.element(dialog.getByText('Remote', { exact: true })).not.toBeInTheDocument();
  await expect.element(dialog.getByRole('button', { name: 'custom', exact: true })).toBeVisible();
  expect(create).not.toHaveBeenCalled();
});

it('refreshes only the current connection and saves only custom tokens', async () => {
  await page.viewport(1280, 800);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  vi.spyOn(client.providers, 'get').mockResolvedValue(detail);
  const update = vi.spyOn(client.providers, 'update').mockResolvedValue(provider);
  const pending = Promise.withResolvers<Awaited<ReturnType<typeof client.providers.previewModels>>>();
  const preview = vi.spyOn(client.providers, 'previewModels')
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({
      models: [{ modelId: 'one', name: 'Shadowed' }, { modelId: 'remote-id', name: 'Remote' }],
      remoteAvailable: true,
    })
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue({ models: [{ modelId: 'new', name: 'New model' }], remoteAvailable: true });
  await mount('/agents/providers');
  await page.getByText('Example', { exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const key = dialog.getByLabelText('API key', { exact: true });
  await expect.element(dialog.getByRole('button', { name: 'Loading models…' })).toHaveAttribute('aria-busy', 'true');
  await vi.waitFor(() => expect(preview).toHaveBeenCalledOnce(), { timeout: 2000 });
  const [input, signal] = preview.mock.calls[0];
  expect(input).toEqual({ baseUrl: provider.baseUrl, protocol: provider.protocol, providerId: provider.id });
  await key.fill('partial');
  await key.fill('replacement');
  const remote = dialog.getByText('Remote', { exact: true });
  await expect.element(remote).toBeVisible();
  expect(preview).toHaveBeenCalledTimes(2);
  expect(preview.mock.calls[1][0].apiKey).toBe('replacement');
  expect(signal?.aborted).toBe(true);
  pending.resolve({ models: [{ name: 'Stale', modelId: 'stale' }], remoteAvailable: true });
  await remote.hover();
  await expect.element(page.getByRole('tooltip')).toHaveTextContent('remote-id');
  await expect.element(dialog.getByText('Shadowed')).not.toBeInTheDocument();
  await expect.element(dialog.getByText('Stale')).not.toBeInTheDocument();
  await dialog.getByRole('combobox', { name: /^API protocol/ }).click();
  await page.getByText('Anthropic Messages', { exact: true }).click();
  await expect.element(remote).not.toBeInTheDocument();
  await expect.element(dialog.getByLabelText('Could not load models.')).toBeInTheDocument();
  expect(preview.mock.calls[2][0].protocol).toBe('anthropic');
  await expect.element(dialog.getByRole('button', { name: 'one', exact: true })).toBeVisible();
  const baseUrl = dialog.getByRole('textbox', { name: /^Base URL/ });
  await baseUrl.fill('https://example.com/next');
  await expect.element(dialog.getByText('New model')).toBeVisible();
  expect(preview.mock.calls[3][0].baseUrl).toBe('https://example.com/next');
  await dialog.getByRole('button', { name: 'Save' }).click();
  expect(update).toHaveBeenCalledWith(provider.id, expect.objectContaining({ models: provider.models }), provider.updatedAt);
});

it.each([false, true])('keeps a saved key unless explicitly cleared (clear: %s)', async (shouldClear) => {
  await page.viewport(1280, 800);
  mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([summary]);
  const get = vi.spyOn(client.providers, 'get').mockResolvedValue(detail);
  const preview = vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  const update = vi.spyOn(client.providers, 'update').mockResolvedValue(provider);
  await mount('/agents/providers');
  await page.getByText('Example', { exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const key = dialog.getByLabelText('API key', { exact: true });
  await expect.element(dialog.getByRole('button', { name: 'Remove API key' })).not.toBeInTheDocument();
  await expect.element(key).toHaveAttribute('type', 'password');
  await dialog.getByRole('button', { name: 'Show API key' }).click();
  await expect.element(key).toHaveAttribute('type', 'text');
  await expect.element(key).toHaveValue(detail.apiKey);
  await dialog.getByRole('button', { name: 'Hide API key' }).click();
  await expect.element(key).toHaveAttribute('type', 'password');
  expect(get).toHaveBeenCalledOnce();
  await key.click();
  if (shouldClear) {
    const mod = detectPlatform() === 'mac' ? 'Meta' : 'Control';
    await userEvent.keyboard(`{${mod}>}a{/${mod}}`);
    await userEvent.keyboard('{Backspace}');
    await expect.element(key).toHaveValue('');
  }
  await dialog.getByRole('textbox', { name: /^Name/ }).fill('Renamed');
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalled();
    expect(preview.mock.calls.at(-1)?.[0].apiKey).toBe(shouldClear ? null : undefined);
  }, { timeout: 2000 });
  await dialog.getByRole('button', { name: 'Save' }).click();
  expect(update.mock.calls[0][1].apiKey).toBe(shouldClear ? null : undefined);
});

it('edits the protocol and preserves disabled status when clearing a replacement key', async () => {
  await page.viewport(minimumWindowWidth, 650);
  mockSettings();
  vi.spyOn(client.providers, 'previewModels').mockResolvedValue({ models: [], remoteAvailable: true });
  vi.spyOn(client.providers, 'list').mockResolvedValue([{ ...summary, enabled: false }]);
  vi.spyOn(client.providers, 'get').mockResolvedValue({ ...detail, enabled: false });
  const update = vi.spyOn(client.providers, 'update').mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(provider);
  await mount('/agents/providers');
  const row = page.getByRole('button', { name: /^Example/ });
  await expect.element(row).toBeInTheDocument();
  row.element().focus();
  await userEvent.keyboard('{Enter}');
  const dialog = page.getByRole('dialog', { name: 'Edit provider' });
  const key = dialog.getByLabelText('API key', { exact: true });
  const showKey = dialog.getByRole('button', { name: 'Show API key' });
  await expect.element(key).toHaveValue(detail.apiKey);
  await expect.element(dialog.getByRole('switch')).not.toBeInTheDocument();
  await expect.element(showKey).toBeEnabled();
  await key.fill('example-key');
  await expect.element(key).toHaveAttribute('type', 'password');
  await Promise.all(dialog.element().getAnimations().map((animation) => animation.finished));
  const control = key.element().parentElement!;
  const toggleBox = showKey.element().getBoundingClientRect();
  expect(toggleBox.left).toBeGreaterThanOrEqual(key.element().getBoundingClientRect().right);
  expect(toggleBox.right).toBeLessThan(control.getBoundingClientRect().right);
  await userEvent.keyboard('{Tab}');
  await expect.element(showKey).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(key).toHaveAttribute('type', 'text');
  await expect.element(key).toHaveValue('example-key');
  await dialog.getByRole('button', { name: 'Hide API key' }).click();
  await expect.element(key).toHaveAttribute('type', 'password');
  await showKey.click();
  await key.fill('');
  await expect.element(key).toHaveAttribute('type', 'password');
  await expect.element(showKey).toBeDisabled();
  expect(update).not.toHaveBeenCalled();
  await dialog.getByRole('combobox', { name: /^API protocol/ }).click();
  await page.getByText('Anthropic Messages', { exact: true }).click();
  const notifications = page.getByRole('region', { name: /^Notifications / });
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not save the provider. Try again.');
  await expect.element(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(notifications.getByText('Provider saved.')).toBeVisible();
  expect(update).toHaveBeenCalledWith(provider.id, expect.objectContaining({
    enabled: false,
    apiKey: null,
    protocol: 'anthropic',
    models: provider.models,
    baseUrl: provider.baseUrl,
  }), provider.updatedAt);
});

it.each([1280, minimumWindowWidth])('centers loading and the empty state after retrying a failed read at %ipx', async (width) => {
  await page.viewport(width, 800);
  mockSettings();
  const pending = Promise.withResolvers<never>();
  vi.spyOn(client.providers, 'list').mockReturnValueOnce(pending.promise).mockResolvedValue([]);
  await mount('/agents/providers');
  const main = page.getByRole('main');
  const loading = main.getByRole('status');
  await expect.element(loading).toBeVisible();
  await expect.element(loading).toHaveTextContent('Loading providers…');
  const frame = main.element().getBoundingClientRect();
  const center = frame.left + frame.width / 2;
  function iconBox(state: Element) {
    const media = state.querySelector('[data-slot="empty-icon"]')!;
    expect(media.querySelector('svg[aria-hidden="true"]')).toBeVisible();
    expect(getComputedStyle(media).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    const box = media.getBoundingClientRect();
    expect(box.left + box.width / 2).toBeCloseTo(center, 0);
    return box;
  }
  const spinner = iconBox(loading.element());
  const label = loading.element().querySelector('[data-slot="empty-title"]')!.getBoundingClientRect();
  expect(label.left + label.width / 2).toBeCloseTo(center, 0);
  expect(spinner.top).toBeGreaterThan(frame.top + frame.height * 0.4);
  expect(spinner.bottom).toBeLessThan(frame.top + frame.height * 0.6);
  pending.reject(new Error('Offline'));
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(loading).not.toBeInTheDocument();
  const heading = page.getByRole('heading', { name: 'No providers yet' });
  await expect.element(heading).toBeVisible();
  const empty = heading.element().closest('[data-slot="empty"]')!;
  const icon = iconBox(empty);
  expect(icon.height).toBeCloseTo(spinner.height, 0);
  expect(icon.top).toBeCloseTo(spinner.top, 0);
  expect(empty.textContent).toBe('No providers yet');
  const title = heading.element().getBoundingClientRect();
  expect(title.left + title.width / 2).toBeCloseTo(center, 0);
  expect(title.height).toBeCloseTo(label.height, 0);
  expect(title.top).toBeCloseTo(label.top, 0);
  expect(title.top).toBeGreaterThan(frame.top + frame.height * 0.4);
  expect(title.bottom).toBeLessThan(frame.top + frame.height * 0.65);
  const add = page.getByRole('button', { name: 'Add provider' });
  await expect.element(add).toHaveAttribute('aria-haspopup', 'dialog');
  add.element().focus();
  await userEvent.keyboard('{Enter}');
  const dialog = page.getByRole('dialog', { name: 'Add provider' });
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(add).toHaveFocus();
});

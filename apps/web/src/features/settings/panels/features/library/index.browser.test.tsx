import { inAppEnabled, language, sitesModel, systemProxy } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { client } from '#app/data/client';
import { resources } from '#app/i18n/locales';
import { minimumWindowWidth, mockSettings, mount } from '../../../test-utils';

const path = '/settings/features/library';
const provider = {
  id: '1105eb9f-78bd-439e-b896-9adbdc936af7',
  name: 'Gateway',
  protocol: 'openai-chat' as const,
  baseUrl: 'https://example.com/v1',
  icon: null,
  enabled: true,
  inUse: false,
  customModelCount: 1,
};
const other = { ...provider, name: 'Second', id: '80da0f69-9ba7-4eac-a14c-9f3547436c58' };
const model = { modelId: 'demo:latest', name: 'Example' };
const selection = { key: sitesModel, value: `${provider.id}:${model.modelId}`, updatedAt: 1 } as const;
const selector = page.getByRole('combobox', { name: 'Use model', exact: true });
const providers = page.getByRole('toolbar', { name: 'Providers' });
const modelsList = page.getByRole('toolbar', { name: 'Models' });
const reload = page.getByRole('button', { name: 'Refresh models' });
const loading = page.getByRole('button', { name: 'Loading models…' });
const clear = page.getByRole('button', { name: 'Clear selection' });
const picker = page.getByRole('dialog', { name: 'Use model' });

async function waitForLayout() {
  await Promise.allSettled(document.getAnimations()
    .filter((animation) => animation.effect?.getTiming().iterations === 1)
    .map((animation) => animation.finished));
}

it.each(['zh-Hans', 'zh-Hant', 'ja', 'ko'] as const)('localizes Library navigation and model selection in %s', async (locale) => {
  await page.viewport(1280, 800);
  const { settings, modelSelector, shell } = resources[locale].translation;
  const english = resources.en.translation;
  expect(settings.features).not.toBe(english.settings.features);
  expect(settings.library.model).not.toBe(english.settings.library.model);
  expect(modelSelector.select).not.toBe(english.modelSelector.select);
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: language, value: locale, updatedAt: 1 }]);
  vi.spyOn(client.providers, 'list').mockResolvedValue([]);
  await mount(path);
  await expect.element(page.getByText(settings.features, { exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: settings.sections });
  await nav.getByRole('button', { name: shell.navigation.library, exact: true }).click();
  await expect.element(page.getByText(settings.library.description, { exact: true })).toBeVisible();
  const pickerTrigger = page.getByRole('combobox', { name: settings.library.model });
  await expect.element(pickerTrigger).toHaveTextContent(modelSelector.select);
  await pickerTrigger.click();
  await expect.element(page.getByText(modelSelector.noProviders)).toBeVisible();
});

it.each([1280, minimumWindowWidth])('navigates providers and models at %ipx', async (width) => {
  await page.viewport(width, 800);
  const save = mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([
    provider,
    { ...provider, id: 'disabled', name: 'Disabled', enabled: false },
  ]);
  const models = vi.spyOn(client.providers, 'models').mockResolvedValue({
    models: [model, { name: 'Another', modelId: 'other' }],
    remoteAvailable: true,
  });
  const router = await mount(path);
  await expect.element(page.getByText('Features', { exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Settings sections' });
  await nav.getByRole('button', { name: 'Library', exact: true }).click();
  await expect.element(selector).toHaveTextContent('Select model');
  expect(router.state.location.pathname).toBe(path);
  await selector.click();
  const row = page.getByRole('button', { name: 'Gateway' });
  await expect.element(row).toBeVisible();
  await expect.element(page.getByText('Disabled', { exact: true })).not.toBeInTheDocument();
  expect(models).toHaveBeenCalledExactlyOnceWith(provider.id);
  await expect.element(clear).not.toBeInTheDocument();
  await row.hover();
  await waitForLayout();
  await row.click();
  await expect.element(modelsList).toBeVisible();
  expect(models).toHaveBeenCalledWith(provider.id);
  expect(save).not.toHaveBeenCalled();
  await expect.element(page.getByPlaceholder('Search models')).not.toBeInTheDocument();
  await waitForLayout();
  const right = modelsList.element().getBoundingClientRect();
  const left = providers.element().getBoundingClientRect();
  expect(right.left).toBeGreaterThan(left.right);
  expect(right.top).toBe(left.top);
  expect(right.right).toBeLessThanOrEqual(width);
  const option = modelsList.getByRole('button', { name: model.name, exact: true });
  await userEvent.keyboard('{Tab}');
  await expect.element(reload).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  await expect.element(option).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(modelsList.getByRole('button', { name: 'Another' })).toHaveFocus();
  await userEvent.keyboard('{ArrowUp}');
  await expect.element(option).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  expect(save).toHaveBeenCalledExactlyOnceWith({ key: sitesModel, value: selection.value });
  await selector.click();
  await expect.element(modelsList).toBeVisible();
  await expect.element(row).toHaveFocus();
  await expect.element(row).toHaveAttribute('aria-pressed', 'true');
  await expect.element(option).toHaveAttribute('aria-pressed', 'true');
  await userEvent.keyboard('{Escape}');
  await expect.element(selector).toHaveAttribute('aria-expanded', 'false');
  await expect.element(selector).toHaveFocus();
  expect(save).toHaveBeenCalledOnce();
});

it('retries loading settings and applies model changes from another window', async () => {
  const read = Promise.withResolvers<Setting[]>();
  const list = vi.spyOn(client.settings, 'list').mockReturnValueOnce(read.promise).mockResolvedValue([]);
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  vi.spyOn(client.providers, 'models').mockResolvedValue({ models: [model], remoteAvailable: true });
  await mount(path);
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.reject(new Error('Offline'));
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not load settings.');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(selector).toHaveTextContent('Select model');
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  list.mockResolvedValue([selection]);
  refresh({ type: 'settings.changed', key: sitesModel });
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  list.mockResolvedValue([]);
  refresh({ type: 'settings.changed', key: sitesModel });
  await expect.element(selector).toHaveTextContent('Select model');
});

it('prevents duplicate clears and reports a failed reset inline when notifications are off', async () => {
  const write = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'list').mockResolvedValue([selection, { key: inAppEnabled, value: 'off', updatedAt: 1 }]);
  const reset = vi.spyOn(client.settings, 'reset').mockReturnValueOnce(write.promise).mockResolvedValue({ key: sitesModel, value: 'none', updatedAt: null });
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  vi.spyOn(client.providers, 'models').mockResolvedValue({ models: [model], remoteAvailable: false });
  await mount(path);
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  await clear.click();
  await expect.element(selector).toHaveAttribute('aria-busy', 'true');
  await expect.element(selector).toHaveAttribute('aria-disabled', 'true');
  await expect.element(clear).not.toBeInTheDocument();
  write.reject(new Error('Offline'));
  const alert = page.getByRole('alert');
  await expect.element(alert).toHaveTextContent('Could not save the setting. Please try again.');
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  await clear.click();
  await expect.element(selector).toHaveTextContent('Select model');
  await expect.element(alert).not.toBeInTheDocument();
  expect(reset).toHaveBeenCalledTimes(2);
});

it('loads enabled providers in parallel and refreshes cached names when switching back', async () => {
  await page.viewport(1280, 800);
  vi.spyOn(client.settings, 'list').mockResolvedValue([selection]);
  vi.spyOn(client.providers, 'list').mockResolvedValue([other, provider, { ...provider, id: 'disabled', enabled: false }]);
  const pending = Promise.withResolvers<{ models: Array<typeof model>; remoteAvailable: boolean }>();
  const second = { ...model, name: 'Second model' };
  const models = vi.spyOn(client.providers, 'models').mockImplementation((id) => (
    id === other.id ? pending.promise : Promise.resolve({ models: [model], remoteAvailable: true })
  ));
  await mount(path);
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  await expect.element(selector).toHaveAttribute('aria-expanded', 'false');
  expect(models).toHaveBeenCalledTimes(2);
  expect(models).toHaveBeenCalledWith(other.id);
  expect(models).toHaveBeenCalledWith(provider.id);
  pending.resolve({ models: [second], remoteAvailable: true });
  await selector.click();
  await expect.element(modelsList.getByText('Example')).toBeVisible();
  expect(models).toHaveBeenCalledTimes(3);
  await providers.getByRole('button', { name: 'Second' }).click();
  await expect.element(modelsList.getByText(second.name)).toBeVisible();
  expect(models).toHaveBeenLastCalledWith(other.id);
  const refresh = Promise.withResolvers<{ models: Array<typeof model>; remoteAvailable: boolean }>();
  models.mockReturnValueOnce(refresh.promise);
  await providers.getByRole('button', { name: provider.name }).click();
  await expect.element(loading).toHaveAttribute('aria-busy', 'true');
  await expect.element(modelsList.getByText('Example')).toBeVisible();
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  expect(models).toHaveBeenLastCalledWith(provider.id);
  refresh.resolve({ models: [{ ...model, name: 'Renamed' }], remoteAvailable: true });
  await expect.element(selector).toHaveTextContent('Gateway / Renamed');
  await expect.element(modelsList.getByText('Renamed')).toBeVisible();
});

it('reloads the selected model when another window enables the proxy', async () => {
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([selection]);
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  const models = vi.spyOn(client.providers, 'models')
    .mockResolvedValueOnce({ models: [], remoteAvailable: false })
    .mockResolvedValue({ models: [model], remoteAvailable: true });
  await mount(path);
  await expect.poll(() => selector.element().textContent).toBe('Unavailable');
  list.mockResolvedValue([selection, { key: systemProxy, value: 'on', updatedAt: 1 }]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'settings.changed', key: systemProxy });
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  expect(models).toHaveBeenCalledTimes(2);
});

it('hides the saved model ID while loading and when discovery fails', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([selection]);
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  const pending = Promise.withResolvers<{ models: Array<typeof model>; remoteAvailable: boolean }>();
  const models = vi.spyOn(client.providers, 'models').mockReturnValue(pending.promise);
  await mount(path);
  await expect.element(selector).toHaveTextContent('Gateway / Loading models…');
  await expect.element(selector).not.toHaveTextContent(model.modelId);
  await selector.click();
  await expect.element(loading).toHaveAttribute('aria-busy', 'true');
  expect(models).toHaveBeenCalledExactlyOnceWith(provider.id);
  pending.reject(new Error('Offline'));
  await expect.poll(() => selector.element().textContent).toBe('Unavailable');
  await expect.element(clear).toBeVisible();
  await expect.element(page.getByText('This provider has no models.')).toBeVisible();
});

it('shows only Unavailable for a missing model and lets the user replace it', async () => {
  const replacement = { name: 'Another', modelId: 'other' };
  const value = `${provider.id}:${replacement.modelId}`;
  vi.spyOn(client.settings, 'list').mockResolvedValue([selection]);
  const save = vi.spyOn(client.settings, 'set').mockResolvedValue({ ...selection, value });
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  vi.spyOn(client.providers, 'models').mockResolvedValue({ models: [replacement], remoteAvailable: true });
  await mount(path);
  await expect.poll(() => selector.element().textContent).toBe('Unavailable');
  await expect.element(clear).toBeVisible();
  await selector.click();
  await modelsList.getByRole('button', { name: replacement.name, exact: true }).click();
  await expect.element(selector).toHaveTextContent('Gateway / Another');
  expect(save).toHaveBeenCalledExactlyOnceWith({ key: sitesModel, value });
});

it('clears from the closed control without opening the picker or fetching again', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([selection]);
  const reset = vi.spyOn(client.settings, 'reset').mockResolvedValue({ key: sitesModel, value: 'none', updatedAt: null });
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  const models = vi.spyOn(client.providers, 'models').mockResolvedValue({ models: [model], remoteAvailable: true });
  await mount(path);
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  await clear.click();
  await expect.element(selector).toHaveTextContent('Select model');
  await expect.element(selector).toHaveAttribute('aria-expanded', 'false');
  await expect.element(selector).toHaveFocus();
  expect(reset).toHaveBeenCalledExactlyOnceWith(sitesModel);
  expect(models).toHaveBeenCalledExactlyOnceWith(provider.id);
});

it('keeps the provider focused while the model list loads', async () => {
  await page.viewport(minimumWindowWidth, 800);
  const save = mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  const pending = Promise.withResolvers<{ models: Array<typeof model>; remoteAvailable: boolean }>();
  vi.spyOn(client.providers, 'models').mockReturnValue(pending.promise);
  await mount(path);
  await selector.click();
  await providers.getByRole('button').click();
  await expect.element(loading).toHaveAttribute('aria-busy', 'true');
  await expect.element(providers.getByRole('button')).toHaveFocus();
  pending.resolve({ models: [model], remoteAvailable: true });
  await expect.element(modelsList).toBeVisible();
  await expect.element(providers.getByRole('button')).toHaveFocus();
  expect(save).not.toHaveBeenCalled();
});

it('keeps unavailable selections until cleared and refreshes after provider changes', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([selection]);
  const reset = vi.spyOn(client.settings, 'reset').mockResolvedValue({ key: sitesModel, value: 'none', updatedAt: null });
  const list = vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  vi.spyOn(client.providers, 'models').mockResolvedValue({ models: [model], remoteAvailable: true });
  await mount(path);
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  list.mockResolvedValue([{ ...provider, enabled: false }]);
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  refresh({ type: 'providers.changed', id: provider.id });
  await expect.poll(() => selector.element().textContent).toBe('Unavailable');
  await selector.click();
  await expect.element(page.getByText(/Add or enable a provider/)).toBeVisible();
  await clear.click();
  await expect.element(selector).toHaveAttribute('aria-expanded', 'false');
  await expect.element(selector).toHaveFocus();
  await expect.element(clear).not.toBeInTheDocument();
  await expect.element(selector).toHaveTextContent('Select model');
  expect(reset).toHaveBeenCalledWith(sitesModel);
});

it('retries model discovery and keeps custom models selectable offline', async () => {
  const save = mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider]);
  const pending = Promise.withResolvers<{ models: Array<typeof model>; remoteAvailable: boolean }>();
  vi.spyOn(client.providers, 'models')
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue({ models: [model], remoteAvailable: false });
  await mount(path);
  await selector.click();
  await page.getByRole('button', { name: 'Gateway' }).click();
  await expect.element(loading).toHaveAttribute('aria-busy', 'true');
  pending.reject(new Error('Offline'));
  await expect.element(page.getByText('This provider has no models.')).toBeVisible();
  await expect.element(picker.getByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  await reload.click();
  await expect.element(modelsList).toBeVisible();
  await expect.element(picker.getByRole('alert')).not.toBeInTheDocument();
  await expect.element(picker.getByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  await modelsList.getByRole('button', { name: /Example/ }).click();
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  expect(save).toHaveBeenCalledOnce();
});

it.each([1280, minimumWindowWidth])('refreshes only the open provider without exposing remote status at %ipx', async (width) => {
  await page.viewport(width, 800);
  const save = mockSettings();
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider, other]);
  const models = vi.spyOn(client.providers, 'models').mockResolvedValue({ models: [], remoteAvailable: false });
  await mount(path);
  await selector.click();
  await providers.getByRole('button', { name: provider.name }).click();
  await expect.element(page.getByText('This provider has no models.')).toBeVisible();
  await expect.element(picker.getByRole('alert')).not.toBeInTheDocument();
  await expect.element(reload).toBeVisible();
  await waitForLayout();
  const title = picker.getByText('Models', { exact: true });
  const heading = title.element().getBoundingClientRect();
  const icon = reload.element().getBoundingClientRect();
  expect(icon.left).toBeGreaterThan(heading.right);
  expect(icon.top + icon.height / 2).toBeCloseTo(heading.top + heading.height / 2, 0);
  const pending = Promise.withResolvers<{ models: Array<typeof model>; remoteAvailable: boolean }>();
  models.mockClear().mockReturnValueOnce(pending.promise);
  await reload.click();
  await expect.element(loading).toHaveAttribute('aria-disabled', 'true');
  expect(models).toHaveBeenCalledExactlyOnceWith(provider.id);
  pending.resolve({ models: [model], remoteAvailable: false });
  await expect.element(modelsList.getByText(model.name)).toBeVisible();
  await expect.element(reload).toBeVisible();
  await expect.element(picker.getByRole('alert')).not.toBeInTheDocument();
  expect(save).not.toHaveBeenCalled();
});

it('recovers provider loading and handles a provider with no models', async () => {
  mockSettings();
  const pending = Promise.withResolvers<Array<typeof provider>>();
  vi.spyOn(client.providers, 'list')
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue([provider]);
  vi.spyOn(client.providers, 'models').mockResolvedValue({ models: [], remoteAvailable: true });
  await mount(path);
  await expect.element(selector).toHaveAttribute('aria-disabled', 'true');
  pending.reject(new Error('Offline'));
  await selector.click();
  await expect.element(page.getByText('Could not load providers.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await page.getByRole('button', { name: 'Gateway' }).click();
  await expect.element(page.getByText('This provider has no models.')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(selector).toHaveFocus();
});

it('discards an unfinished switch and keeps the saved model when a write fails', async () => {
  await page.viewport(1280, 800);
  vi.spyOn(client.settings, 'list').mockResolvedValue([selection]);
  const save = vi.spyOn(client.settings, 'set').mockRejectedValue(new Error('Offline'));
  vi.spyOn(client.providers, 'list').mockResolvedValue([provider, other]);
  vi.spyOn(client.providers, 'models').mockImplementation((id) => Promise.resolve({
    models: [id === provider.id ? model : { name: 'Different', modelId: 'second' }],
    remoteAvailable: true,
  }));
  await mount(path);
  const gateway = providers.getByRole('button', { name: provider.name });
  const second = providers.getByRole('button', { name: other.name });
  await selector.click();
  await expect.element(gateway).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(second).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  const option = modelsList.getByRole('button', { name: /Different/ });
  await expect.element(option).toBeVisible();
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  await userEvent.keyboard('{Escape}');
  await expect.element(selector).toHaveFocus();
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  expect(save).not.toHaveBeenCalled();
  await selector.click();
  await expect.element(gateway).toHaveAttribute('aria-pressed', 'true');
  await second.click();
  await option.click();
  await expect.element(page.getByText(/Could not save the setting/)).toBeVisible();
  await expect.element(selector).toHaveTextContent('Gateway / Example');
  expect(save).toHaveBeenCalledExactlyOnceWith({ key: sitesModel, value: `${other.id}:second` });
});

it.each([1280, minimumWindowWidth])('truncates long model options with an ellipsis at %ipx', async (width) => {
  await page.viewport(width, 800);
  mockSettings();
  const name = 'Gateway'.repeat(9);
  const longModel = { ...model, name: 'Example'.repeat(10) };
  vi.spyOn(client.providers, 'list').mockResolvedValue([{ ...provider, name }]);
  vi.spyOn(client.providers, 'models').mockResolvedValue({
    models: [longModel, { modelId: 'small', name: 'Compact' }],
    remoteAvailable: true,
  });
  await mount(path);
  await expect.element(selector).toHaveTextContent('Select model');
  const initial = selector.element().getBoundingClientRect().width;
  await selector.click();
  const providerLabel = providers.getByText(name, { exact: true });
  await expect.element(providerLabel).toBeVisible();
  expect(getComputedStyle(providerLabel.element()).textOverflow).toBe('clip');
  await providers.getByRole('button').click();
  await expect.element(modelsList).toBeVisible();
  await waitForLayout();
  const option = modelsList.getByRole('button', { name: longModel.name, exact: true });
  await expect.element(option).toBeVisible();
  await expect.element(modelsList).not.toHaveTextContent(longModel.modelId);
  const label = modelsList.getByText(longModel.name, { exact: true }).element();
  const shortLabel = modelsList.getByText('Compact', { exact: true }).element();
  expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
  expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
  expect(label.clientHeight).toBe(shortLabel.clientHeight);
  expect(shortLabel.scrollWidth).toBeLessThanOrEqual(shortLabel.clientWidth);
  expect(modelsList.element().scrollWidth).toBeLessThanOrEqual(modelsList.element().clientWidth);
  await option.click();
  await expect.element(selector).toHaveTextContent(`${name} / ${longModel.name}`);
  await expect.element(selector).not.toHaveTextContent(longModel.modelId);
  await waitForLayout();
  const bounds = selector.element().getBoundingClientRect();
  expect(bounds.right).toBeLessThanOrEqual(width);
  expect(bounds.width).toBeGreaterThan(initial);
  expect(bounds.height).toBeGreaterThan(32);
});

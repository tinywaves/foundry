import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import astryxHans from '@astryxdesign/core/locales/zh-CN.generated.js';
import { language } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { client } from '../../../../app/client';
import { resources } from '../../../../app/i18n/locales';
import { mockLanguages, mockSettings, mount } from '../../test-utils';

const path = '/settings/workspace/language';
const ja = resources.ja.translation;
const ko = resources.ko.translation;
const zhHans = resources['zh-Hans'].translation;
const zhHant = resources['zh-Hant'].translation;

it('switches languages in place using autonyms and preserves the current URL', async () => {
  await page.viewport(1280, 850);
  const save = mockSettings();
  const router = await mount(path);
  const selector = page.getByRole('combobox', { name: 'Language', exact: true });
  await expect.element(selector).toHaveTextContent('System');
  await selector.click();
  const locales = ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko'] as const;
  const options = page.getByRole('option');
  await expect.element(options.first()).toBeVisible();
  expect(options.all().map((option) => option.element().textContent)).toEqual([
    'System',
    ...locales.map((locale) => resources[locale].translation.settings.language.nativeName),
  ]);
  for (const locale of locales) {
    const copy = resources[locale].translation.settings.language;
    const option = page.getByRole('option', { name: copy.nativeName });
    await expect.element(option.getByText(copy.nativeName)).toHaveAttribute('lang', locale);
    await option.click();
    await expect.element(page.getByRole('heading', { name: copy.title })).toBeVisible();
    expect(document.documentElement.lang).toBe(locale);
    expect(router.state.location.pathname).toBe(path);
    expect(save).toHaveBeenLastCalledWith({ key: language, value: locale });
    const control = page.getByRole('combobox', { name: copy.label, exact: true });
    await expect.element(control).toHaveTextContent(copy.nativeName);
    await control.click();
  }
  await page.getByRole('option', { name: ko.common.system }).click();
  await expect.element(selector).toHaveTextContent('System');
  expect(save).toHaveBeenLastCalledWith({ key: language, value: 'system' });
});

it('resolves system preferences per window and never persists the fallback', async () => {
  const languages = mockLanguages(['fr-FR', 'de']);
  const save = mockSettings();
  await mount(path);
  await expect.element(page.getByRole('combobox', { name: 'Language' })).toHaveTextContent('System');
  expect(document.documentElement.lang).toBe('en');
  languages.mockReturnValue(['fr', 'zh-HK', 'en-US']);
  dispatchEvent(new Event('languagechange'));
  const selector = page.getByRole('combobox', { name: zhHant.settings.language.label, exact: true });
  await expect.element(selector).toHaveTextContent(zhHant.common.system);
  expect(document.documentElement.lang).toBe('zh-Hant');
  expect(save).not.toHaveBeenCalled();
  await selector.click();
  await page.getByRole('option', { name: ja.settings.language.nativeName }).click();
  const fixed = page.getByRole('combobox', { name: ja.settings.language.label, exact: true });
  await expect.element(fixed).toHaveTextContent(ja.settings.language.nativeName);
  languages.mockReturnValue(['ko-KR']);
  dispatchEvent(new Event('languagechange'));
  await fixed.click();
  await page.getByRole('option', { name: ja.common.system }).click();
  await expect.element(page.getByRole('heading', { name: ko.settings.language.title })).toBeVisible();
  expect(save).toHaveBeenCalledTimes(2);
});

it('switches Foundry labels and built-in Astryx controls together', async () => {
  const languages = mockLanguages(['en-US']);
  const save = mockSettings();
  await mount('/settings/workspace/appearance');
  await expect.element(page.getByRole('button', { name: 'Copy code' })).toBeVisible();
  languages.mockReturnValue(['zh-CN']);
  dispatchEvent(new Event('languagechange'));
  await expect.element(page.getByRole('heading', { name: zhHans.settings.appearance.title })).toBeVisible();
  await expect.element(page.getByRole('button', { name: astryxHans['@astryx.codeBlock.copyCode'] })).toBeVisible();
  languages.mockReturnValue(['fr-FR']);
  dispatchEvent(new Event('languagechange'));
  await expect.element(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
  await expect.element(page.getByRole('button', { name: 'Copy code' })).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});

it('prefers native desktop languages and refreshes them on focus', async () => {
  const getPreferredLanguages = vi.fn().mockResolvedValue(['de', 'zh-SG']);
  vi.stubGlobal('foundryDesktop', { isMac: true, setTheme: vi.fn(), getPreferredLanguages });
  const save = mockSettings();
  await mount(path);
  await expect.element(page.getByRole('heading', { name: zhHans.settings.language.title })).toBeVisible();
  getPreferredLanguages.mockResolvedValue(['ja-JP']);
  dispatchEvent(new Event('focus'));
  await expect.element(page.getByRole('heading', { name: ja.settings.language.title })).toBeVisible();
  getPreferredLanguages.mockRejectedValue(new Error('Unavailable'));
  dispatchEvent(new Event('focus'));
  await expect.element(page.getByRole('heading', { name: 'Language & region' })).toBeVisible();
  expect(save).not.toHaveBeenCalled();
});

it('localizes search, panels and the shell on live changes without a reload', async () => {
  await page.viewport(375, 750);
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const router = await mount('/settings/workspace/appearance');
  const search = page.getByRole('combobox', { name: 'Search settings' });
  await search.fill(ko.settings.language.nativeName);
  await expect.element(page.getByRole('option', { name: /Language/ })).toBeVisible();
  await userEvent.keyboard('{Enter}');
  expect(router.state.location.pathname).toBe(path);
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  list.mockResolvedValue([{ key: language, value: 'zh-Hans', updatedAt: 1 }]);
  refresh();
  await expect.element(page.getByRole('heading', { name: zhHans.settings.language.title })).toBeVisible();
  const localizedSearch = page.getByRole('combobox', { name: zhHans.settings.search.label });
  await localizedSearch.fill('Language');
  await expect.element(page.getByRole('option').getByText(zhHans.settings.language.label, { exact: true })).toBeVisible();
  await localizedSearch.fill(zhHans.settings.shortcuts.toggleSidebar.label);
  await expect.element(page.getByRole('option').getByText(zhHans.settings.shortcuts.toggleSidebar.label, { exact: true })).toBeVisible();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('textbox', { name: zhHans.settings.shortcuts.toggleSidebar.inputLabel })).toBeVisible();
  await page.getByRole('button', { name: zhHans.common.close, exact: true }).click();
  await expect.element(page.getByRole('button', { name: zhHans.shell.connection.test })).toBeVisible();
  list.mockResolvedValue([]);
  refresh();
  await expect.element(page.getByRole('button', { name: 'Test connection' })).toBeVisible();
});

it('keeps long translated navigation labels readable on narrow screens', async () => {
  await page.viewport(320, 720);
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: language, value: 'ja', updatedAt: 1 }]);
  await mount(path);
  const nav = page.getByRole('navigation', { name: ja.settings.sections });
  await expect.element(nav).toBeVisible();
  const { appearance, notifications, shortcuts, language: languagePanel } = ja.settings;
  for (const { title } of [appearance, notifications, shortcuts, languagePanel]) {
    const label = nav.getByText(title, { exact: true }).element();
    expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
  }
  await nav.getByRole('button', { name: shortcuts.title }).click();
  await expect.element(page.getByRole('textbox', { name: shortcuts.toggleSidebar.inputLabel })).toBeVisible();
});

it('retries a failed load and keeps the previous language when saving fails', async () => {
  const pending = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'list').mockRejectedValueOnce(new Error('Offline')).mockResolvedValue([]);
  vi.spyOn(client.settings, 'set').mockReturnValue(pending.promise);
  await mount(path);
  await page.getByRole('button', { name: 'Retry' }).click();
  const selector = page.getByRole('combobox', { name: 'Language' });
  await selector.click();
  await page.getByRole('option', { name: ja.settings.language.nativeName }).click();
  await expect.element(selector).toBeDisabled();
  pending.reject(new Error('Offline'));
  await expect.element(page.getByText('Could not save the setting. Please try again.')).toBeVisible();
  await expect.element(selector).toBeEnabled();
  await expect.element(selector).toHaveTextContent('System');
  expect(document.documentElement.lang).toBe('en');
});

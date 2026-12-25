import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { inAppEnabled, language, timeFormat, timeZone } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { client } from '#app/data/client';
import { resources } from '#app/i18n/locales';
import { mockLanguages, minimumWindowWidth, mockSettings, mount } from '../../../test-utils';

const path = '/settings/workspace/language';
const ja = resources.ja.translation;
const ko = resources.ko.translation;
const zhHans = resources['zh-Hans'].translation;
const zhHant = resources['zh-Hant'].translation;

it('follows an unlisted system time zone and saves explicit zone and format choices', async () => {
  await page.viewport(1280, 850);
  const save = mockSettings();
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-02-12T16:05:09Z'));
  const system = new Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...system, timeZone: 'Europe/Paris' });
  await mount(path);
  const zone = page.getByRole('combobox', { name: 'Time zone' });
  const format = page.getByRole('combobox', { name: 'Time format' });
  await expect.element(zone).toHaveTextContent('System');
  await expect.element(format).toHaveTextContent('YYYY-MM-DD HH:mm:ss');
  await expect.element(page.getByText('Current time · Europe/Paris')).toBeVisible();
  await expect.element(page.getByText('2026-02-12 17:05:09')).toBeVisible();
  expect(save).not.toHaveBeenCalled();
  await zone.click();
  await expect.element(page.getByRole('option', { name: 'UTC', exact: true })).toBeVisible();
  expect(page.getByRole('option').all().map((option) => option.element().textContent)).toEqual([
    'System',
    'Los Angeles (UTC-08)',
    'New York (UTC-05)',
    'Singapore (UTC+08)',
    'Tokyo (UTC+09)',
    'UTC',
  ]);
  await page.getByRole('option', { name: 'New York (UTC-05)', exact: true }).click();
  await expect.element(page.getByText('Current time · America/New_York')).toBeVisible();
  await expect.element(page.getByText('2026-02-12 11:05:09')).toBeVisible();
  expect(save).toHaveBeenLastCalledWith({ key: timeZone, value: 'America/New_York' });
  await format.click();
  await page.getByRole('option', { name: 'MM/DD/YYYY hh:mm:ss A' }).click();
  await expect.element(page.getByText('02/12/2026 11:05:09 AM')).toBeVisible();
  expect(save).toHaveBeenLastCalledWith({ key: timeFormat, value: 'MM/DD/YYYY hh:mm:ss A' });
  await zone.click();
  await page.getByRole('option', { name: 'Singapore (UTC+08)', exact: true }).click();
  await expect.element(page.getByText('Current time · Asia/Singapore')).toBeVisible();
  await expect.element(page.getByText('02/13/2026 12:05:09 AM')).toBeVisible();
  expect(save).toHaveBeenLastCalledWith({ key: timeZone, value: 'Asia/Singapore' });
  await zone.click();
  await page.getByRole('option', { name: 'System', exact: true }).click();
  await expect.element(page.getByText('02/12/2026 05:05:09 PM')).toBeVisible();
  expect(save).toHaveBeenLastCalledWith({ key: timeZone, value: 'system' });
});

it('shows a ticking system clock and refreshes both preferences on live changes', async () => {
  const system = new Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...system, timeZone: 'Asia/Tokyo' });
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  await mount(path);
  await expect.element(page.getByText('Current time · Asia/Tokyo')).toBeVisible();
  await expect.element(page.getByRole('combobox', { name: 'Time zone' })).toHaveTextContent('System');
  const clock = page.getByRole('time');
  await expect.element(clock).toBeVisible();
  const first = clock.element().textContent;
  await expect.poll(() => clock.element().textContent).not.toBe(first);
  list.mockResolvedValue([
    { key: timeZone, value: 'UTC', updatedAt: 1 },
    { key: timeFormat, value: 'HH:mm:ss', updatedAt: 1 },
  ]);
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  refresh();
  await expect.element(page.getByText('Current time · UTC')).toBeVisible();
  expect(clock.element().textContent).toMatch(/^\d{2}:\d{2}:\d{2}$/);
});

it('opens regional settings and keeps the saved preview after a failed change', async () => {
  await page.viewport(minimumWindowWidth, 720);
  vi.spyOn(client.settings, 'list').mockResolvedValue([
    { key: language, value: 'zh-Hans', updatedAt: 1 },
    { key: timeZone, value: 'Asia/Shanghai', updatedAt: 1 },
  ]);
  vi.spyOn(client.settings, 'set').mockRejectedValue(new Error('Offline'));
  const router = await mount('/settings/workspace/shortcuts');
  const nav = page.getByRole('navigation', { name: zhHans.settings.sections });
  await nav.getByRole('button', { name: zhHans.settings.language.title }).click();
  expect(router.state.location.pathname).toBe(path);
  const { timeZone: zone, timeFormat: format } = zhHans.settings.region;
  await expect.element(page.getByRole('combobox', { name: format.label })).toBeVisible();
  const selector = page.getByRole('combobox', { name: zone.label });
  await selector.click();
  await expect.element(page.getByRole('option', { name: zone.shanghai, exact: false })).toBeVisible();
  expect(page.getByRole('option').all()).toHaveLength(6);
  await page.getByRole('option', { name: zone.tokyo, exact: false }).click();
  await expect.element(page.getByText(zhHans.settings.saveError)).toBeVisible();
  expect(selector.element().textContent).toContain(zone.shanghai);
  const heading = zhHans.settings.region.currentTime.replace('{{zone}}', 'Asia/Shanghai');
  await expect.element(page.getByText(heading)).toBeVisible();
});

it('switches languages in place using autonyms and preserves the current URL', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const setMenuLocale = vi.fn();
  vi.stubGlobal('foundryDesktop', { isMac: true, setMenuLocale });
  const save = mockSettings();
  const router = await mount(path);
  const selector = page.getByRole('combobox', { name: 'Language', exact: true });
  await expect.element(selector).toHaveTextContent('System');
  await selector.click();
  const locales = ['zh-Hans', 'zh-Hant', 'en', 'ja', 'ko'] as const;
  const options = page.getByRole('option');
  await expect.element(options.first()).toBeVisible();
  const triggerTop = selector.element().getBoundingClientRect().top;
  await expect.poll(() => options.first().element().getBoundingClientRect().top).toBeCloseTo(triggerTop, 0);
  expect(options.all().map((option) => option.element().textContent)).toEqual([
    'System',
    ...locales.map((locale) => resources[locale].translation.settings.language.nativeName),
  ]);
  for (const locale of locales) {
    const copy = resources[locale].translation.settings.language;
    const option = page.getByRole('option', { name: copy.nativeName });
    await expect.element(option.getByText(copy.nativeName)).toHaveAttribute('lang', locale);
    await option.click();
    await expect.element(page.getByRole('region', { name: copy.title })).toBeVisible();
    expect(document.documentElement.lang).toBe(locale);
    expect(setMenuLocale).toHaveBeenLastCalledWith(locale);
    expect(router.state.location.pathname).toBe(path);
    expect(save).toHaveBeenLastCalledWith({ key: language, value: locale });
    const control = page.getByRole('combobox', { name: copy.label, exact: true });
    await expect.element(page.getByRole('heading', { name: copy.label, exact: true })).toBeVisible();
    await expect.element(control).toHaveTextContent(copy.nativeName);
    await control.click();
  }
  const menu = page.getByRole('listbox');
  await expect.poll(() => menu.element().scrollTop).toBeGreaterThan(0);
  menu.element().scrollTop = 0;
  await page.getByRole('option', { name: ko.common.system }).click();
  await expect.element(selector).toHaveTextContent('System');
  expect(setMenuLocale).toHaveBeenLastCalledWith('en');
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
  await expect.element(page.getByRole('region', { name: ko.settings.language.title })).toBeVisible();
  expect(save).toHaveBeenCalledTimes(2);
});

it('prefers native desktop languages and refreshes them on focus', async () => {
  const getPreferredLanguages = vi.fn().mockResolvedValue(['de', 'zh-SG']);
  const setMenuLocale = vi.fn();
  vi.stubGlobal('foundryDesktop', { isMac: true, getPreferredLanguages, setMenuLocale });
  const save = mockSettings();
  await mount(path);
  await expect.element(page.getByRole('region', { name: zhHans.settings.language.title })).toBeVisible();
  expect(setMenuLocale).toHaveBeenLastCalledWith('zh-Hans');
  getPreferredLanguages.mockResolvedValue(['ja-JP']);
  dispatchEvent(new Event('focus'));
  await expect.element(page.getByRole('region', { name: ja.settings.language.title })).toBeVisible();
  expect(setMenuLocale).toHaveBeenLastCalledWith('ja');
  getPreferredLanguages.mockRejectedValue(new Error('Unavailable'));
  dispatchEvent(new Event('focus'));
  await expect.element(page.getByRole('region', { name: 'Language & region' })).toBeVisible();
  expect(setMenuLocale).toHaveBeenLastCalledWith('en');
  expect(save).not.toHaveBeenCalled();
});

it('localizes navigation, panels and the shell on live changes without a reload', async () => {
  await page.viewport(minimumWindowWidth, 750);
  const list = vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const router = await mount('/settings/workspace/shortcuts');
  await page.getByRole('button', { name: 'Language & region', exact: true }).click();
  expect(router.state.location.pathname).toBe(path);
  const refresh = vi.mocked(client.subscribe).mock.calls[0][0];
  list.mockResolvedValue([{ key: language, value: 'zh-Hans', updatedAt: 1 }]);
  refresh();
  await expect.element(page.getByRole('region', { name: zhHans.settings.language.title })).toBeVisible();
  const nav = page.getByRole('navigation', { name: zhHans.settings.sections });
  await nav.getByRole('button', { name: zhHans.settings.shortcuts.title }).click();
  await expect.element(page.getByRole('button', { name: zhHans.settings.shortcuts.clear })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('button', { name: zhHans.settings.title, exact: true })).toBeVisible();
  list.mockResolvedValue([]);
  refresh();
  await expect.element(page.getByRole('button', { name: 'Settings', exact: true })).toBeVisible();
});

it('retries a failed load and keeps the previous language when saving fails', async () => {
  const pending = Promise.withResolvers<Setting>();
  const read = Promise.withResolvers<Setting[]>();
  vi.spyOn(client.settings, 'list').mockReturnValueOnce(read.promise).mockResolvedValue([
    { key: inAppEnabled, value: 'off', updatedAt: 1 },
  ]);
  vi.spyOn(client.settings, 'set').mockReturnValue(pending.promise);
  await mount(path);
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.reject(new Error('Offline'));
  await expect.element(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  const selector = page.getByRole('combobox', { name: 'Language' });
  await selector.click();
  await page.getByRole('option', { name: ja.settings.language.nativeName }).click();
  await expect.element(selector).toBeDisabled();
  pending.reject(new Error('Offline'));
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not save the setting. Please try again.');
  await expect.element(selector).toBeEnabled();
  await expect.element(selector).toHaveTextContent('System');
  expect(document.documentElement.lang).toBe('en');
});

it('aligns the three selects at minimum width and restores the shortcuts panel on back', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const save = mockSettings();
  const router = await mount('/settings/workspace/shortcuts');
  const item = page.getByRole('button', { name: 'Language & region' });
  await item.click();
  await expect.element(item).toHaveAttribute('aria-current', 'page');
  const panel = page.getByRole('region', { name: 'Language & region' });
  await expect.element(panel.getByRole('time')).toBeVisible();
  const controls = panel.getByRole('combobox').all();
  expect(controls).toHaveLength(3);
  const { left, width } = controls[0].element().getBoundingClientRect();
  for (const control of controls) {
    expect(control.element().getBoundingClientRect()).toMatchObject({ left, width });
  }
  expect(panel.element().scrollWidth).toBeLessThanOrEqual(panel.element().clientWidth);
  const zone = panel.getByRole('combobox', { name: 'Time zone' });
  zone.element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('listbox')).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(zone).toHaveFocus();
  expect(save).not.toHaveBeenCalled();
  await router.navigate(-1);
  await expect.element(page.getByRole('button', { name: 'Toggle sidebar shortcut' })).toBeVisible();
});

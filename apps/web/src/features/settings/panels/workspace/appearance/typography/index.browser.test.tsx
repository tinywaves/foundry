import { interfaceFont, monospaceFont } from '@foundry/contracts';
import type { Setting } from '@foundry/contracts';
import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { client } from '#app/data/client';
import { resources } from '#app/i18n/locales';
import { minimumWindowWidth, mockLanguages, mockSettings, mount } from '../../../../test-utils';

const appearance = '/settings/workspace/appearance';
const face = page.getByRole('combobox', { name: 'Interface font' });
const mono = page.getByRole('combobox', { name: 'Monospace font' });
const code = page.getByRole('code');
const text = page.getByText(resources.en.translation.settings.appearance.interfaceFont.sampleTitle);
const option = (name: string) => page.getByRole('option', { name, exact: true });
const bodyFont = () => getComputedStyle(text.element()).fontFamily;
const codeFont = () => getComputedStyle(code.element()).fontFamily;

it('separates the font rows without drawing a line under the last preview', async () => {
  mockSettings();
  await mount(appearance);
  await expect.element(face).toBeVisible();
  const first = face.element().closest('[role="listitem"]')!;
  const last = mono.element().closest('[role="listitem"]')!;
  expect(getComputedStyle(first).borderBottomWidth).toBe('1px');
  expect(getComputedStyle(first).borderBottomColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(getComputedStyle(last).borderBottomWidth).toBe('0px');
});

it('updates the typography heading and copy action when the system language changes', async () => {
  const languages = mockLanguages(['en-US']);
  const save = mockSettings();
  await mount(appearance);
  for (const [language, locale] of [['en-US', 'en'], ['zh-CN', 'zh-Hans'], ['fr-FR', 'en']] as const) {
    languages.mockReturnValue([language]);
    dispatchEvent(new Event('languagechange'));
    const labels = resources[locale].translation.settings.appearance;
    await expect.element(page.getByRole('heading', { name: labels.typography })).toBeVisible();
    await expect.element(page.getByRole('button', { name: labels.monospaceFont.copy })).toBeInTheDocument();
  }
  expect(save).not.toHaveBeenCalled();
});

it('applies each font independently and restores system fonts', async () => {
  const save = mockSettings();
  await mount(appearance);
  const menu = page.getByRole('listbox');
  await expect.element(face).toBeEnabled();
  expect(bodyFont()).toContain('system-ui');
  expect(codeFont()).toContain('ui-monospace');
  await face.click();
  await expect.element(option('Example Sans')).toBeVisible();
  expect(getComputedStyle(option('System').getByText('System').element()).fontFamily).toContain('system-ui');
  expect(getComputedStyle(option('Example Sans').getByText('Example Sans').element()).fontFamily).toContain('Example Sans');
  await option('Example Sans').click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.poll(bodyFont).toContain('Example Sans');
  expect(save).toHaveBeenCalledWith({ key: interfaceFont, value: 'Example Sans' });
  expect(codeFont()).toContain('ui-monospace');
  await expect.element(face).toHaveFocus();
  await userEvent.keyboard('{Tab}');
  await expect.element(mono).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(option('Example Mono')).toBeVisible();
  await expect.element(option('System')).toHaveFocus();
  expect(getComputedStyle(option('System').getByText('System').element()).fontFamily).toContain('ui-monospace');
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(option('Example Sans')).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(option('Example Mono')).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(menu).not.toBeInTheDocument();
  await expect.poll(codeFont).toContain('Example Mono');
  expect(getComputedStyle(mono.getByText('Example Mono').element()).fontFamily).toContain('Example Mono');
  expect(bodyFont()).toContain('Example Sans');
  expect(save).toHaveBeenCalledWith({ key: monospaceFont, value: 'Example Mono' });
  await face.click();
  await option('System').click();
  await expect.element(menu).not.toBeInTheDocument();
  await expect.poll(bodyFont).toContain('system-ui');
  expect(codeFont()).toContain('Example Mono');
  await mono.click();
  await option('System').click();
  await expect.poll(codeFont).toContain('ui-monospace');
});

it('keeps both previews transparent while switching TypeScript token colors with the theme', async () => {
  mockSettings();
  await mount(appearance);
  await expect.element(code).toBeVisible();
  const lines = code.element().querySelectorAll('[data-slot="code-block-line"]');
  expect(lines).toHaveLength(3);
  expect(getComputedStyle(lines[0], '::before').content).toContain('counter(line)');
  expect(code.element().textContent).toContain('function greet(name: string): string');
  const keyword = page.getByText('function', { exact: true });
  await expect.element(keyword).toBeVisible();
  const previews = [text.element().parentElement!, code.element().closest('[data-slot="code-block"]')!];
  function expectTransparentPreviews() {
    for (const preview of previews) {
      expect(getComputedStyle(preview).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    }
  }
  expectTransparentPreviews();
  const original = getComputedStyle(keyword.element()).color;
  const isDark = document.documentElement.classList.contains('dark');
  await page.getByRole('combobox', { name: 'Color theme' }).click();
  await option(isDark ? 'Light' : 'Dark').click();
  await expect.poll(() => getComputedStyle(keyword.element()).color).not.toBe(original);
  expectTransparentPreviews();
});

it('lets users retry discovery and replace an unavailable font without overflowing the dialog', async () => {
  await page.viewport(minimumWindowWidth, 600);
  const saved = 'A long font name that is no longer available on this computer';
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: interfaceFont, value: saved, updatedAt: 1 }]);
  const fonts = Promise.withResolvers<string[]>();
  vi.spyOn(client.settings, 'fonts').mockReturnValueOnce(fonts.promise).mockResolvedValue([]);
  await mount(appearance);
  await expect.element(face).toBeDisabled();
  await expect.element(mono).toBeDisabled();
  fonts.reject(new Error('Offline'));
  await expect.element(page.getByRole('alert')).toHaveTextContent('Could not load installed fonts.');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(face).toHaveTextContent(`${saved} (unavailable)`);
  const selectors = page.getByRole('combobox').all().map((item) => item.element().getBoundingClientRect());
  expect(new Set(selectors.map((rect) => rect.left)).size).toBe(1);
  expect(new Set(selectors.map((rect) => rect.width)).size).toBe(1);
  const section = page.getByRole('region', { name: 'Appearance' }).element();
  expect(section.scrollWidth).toBe(section.clientWidth);
  await face.click();
  await expect.element(option(`${saved} (unavailable)`)).toHaveAttribute('aria-disabled', 'true');
  await expect.element(option('System')).toBeVisible();
});

it('reports a failed font write through in-app notifications and accepts a retry', async () => {
  const write = Promise.withResolvers<Setting>();
  const save = mockSettings().mockReturnValueOnce(write.promise);
  await mount(appearance);
  await face.click();
  await option('Example Sans').click();
  await expect.element(face).toBeDisabled();
  await expect.element(mono).toBeEnabled();
  write.reject(new Error('Offline'));
  await expect.element(page.getByRole('region', { name: /^Notifications / }).getByRole('alert')).toHaveTextContent('Could not save the setting. Please try again.');
  await expect.element(page.getByRole('region', { name: 'Appearance' }).getByRole('alert')).not.toBeInTheDocument();
  await expect.element(face).toHaveTextContent('System');
  await face.click();
  await option('Example Sans').click();
  await expect.element(face).toHaveTextContent('Example Sans');
  expect(save).toHaveBeenCalledTimes(2);
});

import { expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { Setting } from '@foundry/contracts';
import { colorTheme, interfaceFont, monospaceFont } from '@foundry/contracts';
import { client } from '../../../../app/client';
import { mockSettings, mount } from '../../test-utils';

const appearance = '/settings/workspace/appearance';

it('applies theme and font selections to the app and previews', async () => {
  const setTheme = vi.fn();
  vi.stubGlobal('foundryDesktop', { setTheme });
  const save = mockSettings();
  await mount(appearance);
  await expect.element(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
  expect(setTheme).toHaveBeenLastCalledWith(expect.stringMatching(/^(light|dark)$/), true);
  await page.getByText('Dark', { exact: true }).click();
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeChecked();
  expect(document.head.querySelector('link[rel="icon"][type="image/png"]')?.getAttribute('href'))
    .toBe('/favicon-dark.png');
  expect(setTheme).toHaveBeenLastCalledWith('dark', false);
  expect(save).toHaveBeenCalledWith({ key: colorTheme, value: 'dark' });
  const body = page.getByText('Check your connection');
  const code = page.getByRole('code');
  await expect.element(code).toHaveTextContent('foundry ping --json');
  await expect.element(page.getByRole('button', { name: 'Copy code' })).toBeVisible();
  expect(getComputedStyle(body.element()).fontFamily).toContain('system-ui');
  expect(getComputedStyle(code.element()).fontFamily).toContain('ui-monospace');
  await page.getByRole('combobox', { name: 'Interface font' }).click();
  const systemLabel = page.getByRole('option', { name: 'System' }).getByText('System');
  const sansLabel = page.getByRole('option', { name: 'Example Sans' }).getByText('Example Sans');
  await expect.element(systemLabel).toBeVisible();
  expect(getComputedStyle(systemLabel.element()).fontFamily).toContain('system-ui');
  expect(getComputedStyle(sansLabel.element()).fontFamily).toContain('Example Sans');
  await page.getByRole('option', { name: 'Example Mono' }).click();
  await expect.poll(() => getComputedStyle(body.element()).fontFamily).toContain('Example Mono');
  expect(save).toHaveBeenCalledWith({ key: interfaceFont, value: 'Example Mono' });
  expect(getComputedStyle(code.element()).fontFamily).toContain('ui-monospace');
  await page.getByRole('combobox', { name: 'Monospace font' }).click();
  await expect.element(systemLabel).toBeVisible();
  expect(getComputedStyle(systemLabel.element()).fontFamily).toContain('ui-monospace');
  expect(getComputedStyle(sansLabel.element()).fontFamily).toContain('Example Sans');
  await page.getByRole('option', { name: 'Example Sans' }).click();
  await expect.poll(() => getComputedStyle(code.element()).fontFamily).toContain('Example Sans');
  expect(save).toHaveBeenCalledWith({ key: monospaceFont, value: 'Example Sans' });
  const selected = page.getByRole('combobox', { name: 'Monospace font' }).getByText('Example Sans');
  expect(getComputedStyle(selected.element()).fontFamily).toContain('Example Sans');
});

it('allows a failed settings request to be retried', async () => {
  vi
    .spyOn(client.settings, 'list')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue([]);
  await mount(appearance);
  await expect.element(page.getByText('Could not load settings.')).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(page.getByRole('combobox', { name: 'Interface font' })).toBeVisible();
});

it('keeps the last saved choice when a pending write fails', async () => {
  const read = Promise.withResolvers<Setting[]>();
  const write = Promise.withResolvers<Setting>();
  vi.spyOn(client.settings, 'list').mockReturnValue(read.promise);
  const save = vi.spyOn(client.settings, 'set').mockReturnValue(write.promise);
  await mount(appearance);
  await expect.element(page.getByText('Loading settings…')).toBeVisible();
  read.resolve([{ key: colorTheme, value: 'light', updatedAt: 1 }]);
  await page.getByText('Dark', { exact: true }).click();
  await expect.poll(() => save.mock.calls.length).toBe(1);
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeEnabled();
  await expect.element(page.getByRole('combobox', { name: 'Interface font' })).toBeEnabled();
  await expect.element(page.getByRole('combobox', { name: 'Monospace font' })).toBeEnabled();
  await page.getByText('Dark', { exact: true }).click();
  expect(save).toHaveBeenCalledTimes(1);
  write.reject(new Error('Offline'));
  await expect
    .element(page.getByText('Could not save the setting. Please try again.'))
    .toBeVisible();
  await expect.element(page.getByRole('checkbox', { name: 'Light' })).toBeChecked();
  await expect.element(page.getByRole('checkbox', { name: 'Dark' })).toBeEnabled();
  expect(document.head.querySelector('link[rel="icon"][type="image/png"]')?.getAttribute('href'))
    .toBe('/favicon-light.png');
});

it('keeps System available when font discovery fails or returns no fonts', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([]);
  const fonts = Promise.withResolvers<string[]>();
  vi.spyOn(client.settings, 'fonts').mockReturnValueOnce(fonts.promise).mockResolvedValue([]);
  await mount(appearance);
  const selector = page.getByRole('combobox', { name: 'Interface font' });
  await expect.element(selector).toBeDisabled();
  fonts.reject(new Error('Discovery failed'));
  const loadError = page.getByRole('dialog').getByText('Could not load installed fonts.');
  await expect.element(loadError).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect.element(loadError).not.toBeInTheDocument();
  await selector.click();
  await expect.element(page.getByRole('option', { name: 'System' })).toBeVisible();
  expect(page.getByRole('option').all()).toHaveLength(1);
});

it.each([320, 390])('fits the three theme cards in one row at %ipx', async (width) => {
  await page.viewport(width, 720);
  mockSettings();
  await mount(appearance);
  const group = page.getByRole('radiogroup');
  await expect.element(group).toBeVisible();
  const [light, dark, system] = Array.from(group.element().children, (card) => card.getBoundingClientRect());
  expect(dark.top).toBe(light.top);
  expect(system.top).toBe(light.top);
  expect(system.width).toBeCloseTo(light.width, 0);
  expect(system.right).toBeCloseTo(group.element().getBoundingClientRect().right, 0);
  await group.getByText('Dark', { exact: true }).click();
  await expect.element(group.getByRole('checkbox', { name: 'Dark' })).toBeChecked();
});

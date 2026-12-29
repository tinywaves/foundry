import { ApiError } from '@foundry/client';
import { inAppEnabled, systemProxy } from '@foundry/contracts';
import type { BackupSummary } from '@foundry/contracts';
import { expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { client, queryClient } from '#app/data/client';
import { resources } from '#app/i18n/locales';
import { minimumWindowWidth, mockLanguages, mockSettings, mount } from '../../../../test-utils';

const path = '/settings/workspace/advanced';
const button = (name: string) => page.getByRole('button', { name, exact: true });
const password = page.getByLabelText('Backup password', { exact: true });
const confirmPassword = page.getByLabelText('Confirm password', { exact: true });
const create = button('Create backup…');
const save = button('Save backup');
const preview = button('Preview backup');
const replace = button('Restore and replace');
const notifications = page.getByRole('region', { name: /^Notifications / });
const panel = page.getByRole('region', { name: 'Advanced', exact: true });
const metadata = { createdAt: 1_800_000_000_000, appVersion: '12.0.0', summary: { providers: 3, settings: 6 } };
const inspected = { ...metadata, revision: 'a'.repeat(64), current: { providers: 1, settings: 2 }, removedProviders: ['Local Studio'] };

async function choose(archive = 'encrypted', label = 'Choose backup…') {
  await expect.element(button(label)).toBeVisible();
  const input = document.querySelector<HTMLInputElement>('input[type="file"][accept=".foundry"]')!;
  await userEvent.upload(input, new File([archive], 'saved.foundry'));
}

it.each(['zh-Hans', 'zh-Hant', 'ja', 'ko'] as const)('localizes backup and restore in %s', async (locale) => {
  await page.viewport(minimumWindowWidth, 600);
  mockLanguages([locale]);
  mockSettings();
  const { settings, providers } = resources[locale].translation;
  const copy = settings.advanced.data;
  expect(copy).not.toEqual(resources.en.translation.settings.advanced.data);
  const recoveryFile = `/private/${'nested/'.repeat(30)}backups/before-restore.foundry`;
  vi.spyOn(client.backup, 'summary').mockResolvedValue(metadata.summary);
  vi.spyOn(client.backup, 'inspect').mockResolvedValue(inspected);
  vi.spyOn(client.backup, 'restore').mockResolvedValue({ summary: metadata.summary, recoveryFile });
  await mount(path);
  await button(copy.create).click();
  await expect.element(page.getByRole('rowheader', { name: copy.savedSettings })).toBeVisible();
  await expect.element(page.getByText(copy.passwordHint)).toBeVisible();
  await expect.element(button(copy.showPassword)).toBeDisabled();
  await expect.element(button(copy.showConfirmation)).toBeDisabled();
  await expect.element(button(copy.save)).toBeDisabled();
  await button(providers.cancel).click();
  await choose('encrypted', copy.choose);
  await page.getByLabelText(copy.password, { exact: true }).fill('secret');
  await button(copy.showPassword).click();
  await button(copy.hidePassword).click();
  await button(copy.preview).click();
  await expect.element(page.getByText(copy.removed)).toBeVisible();
  await expect.element(page.getByText(copy.setupHint)).not.toBeInTheDocument();
  const dialog = page.getByRole('dialog', { name: copy.replaceTitle }).element();
  expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
  await button(copy.replace).click();
  const notices = page.getByRole('region', { name: settings.notifications.title, exact: false });
  await expect.element(notices.getByText(copy.recovery, { exact: true })).toBeVisible();
  await expect.element(notices).not.toHaveTextContent('/private/');
  await expect.element(page.getByRole('region', { name: settings.advanced.title }).getByText(copy.recovery)).not.toBeInTheDocument();
});

it.each([minimumWindowWidth, 1280])('backs up complete providers and settings with matching passwords at %ipx', async (width) => {
  await page.viewport(width, 600);
  mockSettings();
  const pending = Promise.withResolvers<BackupSummary>();
  vi.spyOn(client.backup, 'summary').mockReturnValueOnce(pending.promise).mockResolvedValue(metadata.summary);
  const write = Promise.withResolvers<typeof metadata & { archive: string }>();
  const backup = vi.spyOn(client.backup, 'create').mockReturnValue(write.promise);
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const blob = vi.spyOn(URL, 'createObjectURL');
  const router = await mount(path);
  const heading = page.getByRole('heading', { name: 'Data', exact: true });
  await expect.element(heading).toBeVisible();
  expect(heading.element().getBoundingClientRect().top).toBeGreaterThan(page.getByText('Network').element().getBoundingClientRect().top);
  await create.hover();
  await create.click();
  await expect.element(password).toHaveFocus();
  await expect.element(password).toHaveAttribute('autocomplete', 'new-password');
  await expect.element(confirmPassword).toHaveAttribute('autocomplete', 'new-password');
  await expect.element(save).toBeDisabled();
  await expect.element(page.getByText('Loading backup summary…')).toBeVisible();
  pending.reject(new Error('Offline'));
  await expect.element(notifications.getByRole('alert')).toHaveTextContent('Could not load the backup summary. Try again.');
  await button('Retry').click();
  await expect.element(page.getByRole('table')).toBeVisible();
  expect(page.getByRole('rowheader').elements().map((item) => item.textContent)).toEqual(['Providers', 'Saved settings']);
  const dialog = page.getByRole('dialog', { name: 'Create backup' }).element();
  expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth);
  await password.fill('first');
  await confirmPassword.fill('different');
  await expect.element(save).toBeDisabled();
  const mismatch = page.getByText('Passwords do not match.');
  await expect.element(mismatch).toBeVisible();
  await expect.element(confirmPassword).toHaveAttribute('aria-invalid', 'true');
  await expect.element(confirmPassword).toHaveAccessibleDescription('Passwords do not match.');
  const message = mismatch.element().getBoundingClientRect();
  expect(message.left).toBe(page.getByText('Backup password', { exact: true }).element().getBoundingClientRect().left);
  expect(message.top).toBeGreaterThan(confirmPassword.element().getBoundingClientRect().bottom);
  await confirmPassword.fill('first');
  await expect.element(mismatch).not.toBeInTheDocument();
  await expect.element(confirmPassword).not.toHaveAttribute('aria-invalid', 'true');
  await button('Show backup password').hover();
  await button('Show backup password').click();
  await expect.element(password).toHaveAttribute('type', 'text');
  await expect.element(confirmPassword).toHaveAttribute('type', 'password');
  await button('Show password confirmation').click();
  await button('Hide backup password').click();
  await expect.element(password).toHaveAttribute('type', 'password');
  await expect.element(confirmPassword).toHaveAttribute('type', 'text');
  expect(backup).not.toHaveBeenCalled();
  await save.click();
  await expect.element(button('Creating backup…')).toBeDisabled();
  await expect.element(button('Show backup password')).toBeDisabled();
  await expect.element(button('Hide password confirmation')).toBeDisabled();
  expect(backup).toHaveBeenCalledExactlyOnceWith('first');
  write.resolve({ ...metadata, archive: 'encrypted' });
  await expect.element(notifications.getByText('Backup ready for download.')).toBeVisible();
  await expect.element(panel.getByText('Backup ready for download.')).not.toBeInTheDocument();
  await expect.element(notifications.getByRole('alert')).not.toBeInTheDocument();
  expect(click).toHaveBeenCalledOnce();
  expect(click.mock.contexts[0]).toMatchObject({ download: expect.stringMatching(/^foundry-.*\.foundry$/) });
  const file = blob.mock.calls.at(-1)![0] as Blob;
  expect(await file.text()).toBe('encrypted');
  expect(router.state.location.pathname).toBe(path);
});

it('recovers from invalid files and stale previews and requires an explicit replacement', async () => {
  mockSettings();
  const inspect = vi.spyOn(client.backup, 'inspect')
    .mockRejectedValueOnce(new ApiError('INVALID_BACKUP', 'Wrong password'))
    .mockResolvedValue(inspected);
  const restore = vi.spyOn(client.backup, 'restore')
    .mockRejectedValueOnce(new ApiError('BACKUP_CHANGED', 'Changed'))
    .mockResolvedValue({ summary: metadata.summary, recoveryFile: '/backups/recovery.foundry' });
  await mount(path);
  await choose('');
  await expect.element(notifications.getByRole('alert')).toHaveTextContent('Choose a nonempty Foundry backup up to 64 MiB.');
  await expect.element(panel.getByRole('alert')).not.toBeInTheDocument();
  await choose();
  await expect.element(password).toHaveFocus();
  await expect.element(password).toHaveAttribute('autocomplete', 'current-password');
  await expect.element(confirmPassword).not.toBeInTheDocument();
  await password.fill('wrong');
  await button('Show backup password').click();
  await expect.element(password).toHaveAttribute('type', 'text');
  await button('Hide backup password').click();
  await expect.element(password).toHaveAttribute('type', 'password');
  expect(inspect).not.toHaveBeenCalled();
  await preview.click();
  await expect.element(notifications.getByRole('alert')).toHaveTextContent('Could not verify the backup. Check the password or choose another file.');
  await password.fill('secret');
  await preview.click();
  await expect.element(replace).toBeEnabled();
  expect(inspect).toHaveBeenLastCalledWith({ archive: 'encrypted', password: 'secret' });
  expect(restore).not.toHaveBeenCalled();
  await expect.element(page.getByText('Local Studio')).toBeVisible();
  await expect.element(button('Cancel')).toHaveFocus();
  expect(page.getByRole('rowheader').elements().map((item) => item.textContent)).toEqual(['Providers', 'Saved settings']);
  await replace.click();
  expect(restore).toHaveBeenCalledOnce();
  expect(inspect).toHaveBeenCalledTimes(2);
  await expect.element(notifications.getByRole('alert')).toHaveTextContent('Data changed. Preview the backup again before restoring.');
  await expect.element(replace).not.toBeInTheDocument();
  await preview.click();
  await replace.click();
  expect(restore).toHaveBeenLastCalledWith({ password: 'secret', archive: 'encrypted', revision: inspected.revision });
  await expect.element(notifications.getByText('Backup restored. Your previous data is in the backups folder.', { exact: true })).toBeVisible();
  await expect.element(notifications).not.toHaveTextContent('recovery.foundry');
  await expect.element(panel.getByRole('status')).not.toBeInTheDocument();
});

it('explains backup errors without exposing server messages or file paths', async () => {
  await page.viewport(minimumWindowWidth, 600);
  mockSettings();
  const details = `EACCES: /private/${'nested/'.repeat(30)}backups/before-restore.foundry`;
  vi.spyOn(client.backup, 'inspect')
    .mockRejectedValueOnce(new ApiError('UNSUPPORTED_BACKUP', details))
    .mockRejectedValueOnce(new ApiError('INTERNAL_ERROR', details))
    .mockResolvedValue(inspected);
  vi.spyOn(client.backup, 'restore').mockRejectedValue(new ApiError('RECOVERY_FAILED', details));
  await mount(path);
  await choose();
  await password.fill('secret');
  const alert = notifications.getByRole('alert');
  await preview.click();
  await expect.element(alert).toHaveTextContent('Unsupported backup format. Update Foundry or choose another file.');
  await expect.element(notifications).not.toHaveTextContent('/private/');
  await preview.click();
  await expect.element(alert).toHaveTextContent('Could not read the backup. Try again.');
  await expect.element(notifications).not.toHaveTextContent('/private/');
  await preview.click();
  await replace.click();
  await expect.element(alert).toHaveTextContent('Restore stopped without changing data. Check disk space and write permissions.');
  await expect.element(notifications).not.toHaveTextContent('/private/');
  await expect.element(preview).toBeEnabled();
});

it('previews a fresh setup without a destructive action and allows cancelling with Escape', async () => {
  mockSettings();
  vi.spyOn(client.backup, 'inspect').mockResolvedValue({ ...inspected, current: { settings: 0, providers: 0 }, removedProviders: [] });
  const restore = vi.spyOn(client.backup, 'restore').mockResolvedValue({ summary: metadata.summary, recoveryFile: null });
  await mount(path);
  await choose();
  await expect.element(password).toHaveFocus();
  await password.fill('test');
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('heading', { name: 'Restore to this data source?' })).toBeVisible();
  await expect.element(page.getByText(resources.en.translation.settings.advanced.data.setupHint)).toBeVisible();
  await expect.element(replace).not.toBeInTheDocument();
  await expect.element(button('Cancel')).toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect.element(button('Choose backup…')).toBeVisible();
  expect(restore).not.toHaveBeenCalled();
  await choose();
  await password.fill('test');
  await preview.click();
  await button('Restore').click();
  await expect.element(notifications.getByText('Backup restored.')).toBeVisible();
});

it('keeps backup results out of the panel and dialog when in-app notifications are off', async () => {
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: inAppEnabled, value: 'off', updatedAt: 1 }]);
  vi.spyOn(client.backup, 'summary').mockResolvedValue(metadata.summary);
  const backup = vi.spyOn(client.backup, 'create')
    .mockRejectedValueOnce(new ApiError('BACKUP_FAILED', 'Failed'))
    .mockResolvedValue({ ...metadata, archive: 'encrypted' });
  const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  await mount(path);
  await choose('');
  await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  await create.click();
  await password.fill('secret');
  await confirmPassword.fill('secret');
  await save.click();
  await expect.element(save).toBeEnabled();
  expect(backup).toHaveBeenCalledOnce();
  await expect.element(page.getByRole('alert')).not.toBeInTheDocument();
  await save.click();
  await expect.element(create).toBeVisible();
  expect(download).toHaveBeenCalledOnce();
  await expect.element(page.getByText('Backup ready for download.')).not.toBeInTheDocument();
  await expect.element(notifications.getByRole('listitem')).not.toBeInTheDocument();
});

it('refreshes settings, provider data and the open summary on a remote restore', async () => {
  mockSettings();
  const summary = vi.spyOn(client.backup, 'summary').mockResolvedValue({ providers: 0, settings: 0 });
  await mount(path);
  await create.click();
  await expect.element(page.getByRole('table')).toBeVisible();
  queryClient.setQueryData(['providers', 'list'], []);
  summary.mockResolvedValue(metadata.summary);
  vi.spyOn(client.settings, 'list').mockResolvedValue([{ key: systemProxy, value: 'on', updatedAt: 1 }]);
  vi.mocked(client.subscribe).mock.calls[0][0]({ type: 'backup.restored' });
  await expect.element(page.getByRole('cell', { name: '6' })).toBeVisible();
  expect(queryClient.getQueryState(['providers', 'list'])?.isInvalidated).toBe(true);
  await button('Cancel').click();
  await expect.element(page.getByRole('switch', { name: 'Use system proxy' })).toBeChecked();
});

import { ApiError } from '@foundry/client';
import { backupFilename, backupPassword, timeFormat, timeZone } from '@foundry/contracts';
import type { BackupPreview } from '@foundry/contracts';
import FileLockIcon from '@hugeicons/core-free-icons/FileLockIcon';
import Loading02Icon from '@hugeicons/core-free-icons/Loading02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { client } from '#app/data/client';
import { refreshWorkspace } from '#app/data/live-updates';
import { useSources } from '#app/data/sources';
import { useSetting } from '#app/data/settings';
import type { MessageKey } from '#app/i18n';
import { PasswordInput } from '#components/password-input/index';
import { Button } from '#components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '#components/ui/dialog';
import { Field } from '#components/ui/field';
import { useNotifications } from '../../../../../notifications/use-notifications';
import { createTimeFormatter } from '../../language-region/time';
import { downloadBackup } from './backup-file';
import { Summary } from './summary';

const errors: Record<string, MessageKey | undefined> = {
  INVALID_BACKUP: 'settings.advanced.data.invalid',
  BACKUP_TOO_LARGE: 'settings.advanced.data.tooLarge',
  UNSUPPORTED_BACKUP: 'settings.advanced.data.unsupported',
  BACKUP_CHANGED: 'settings.advanced.data.changed',
  BACKUP_FAILED: 'settings.advanced.data.backupError',
  RECOVERY_FAILED: 'settings.advanced.data.recoveryError',
};

export function BackupDialog({ file, onClose }: { file?: File; onClose: () => void }) {
  type Preview = BackupPreview & { archive: string };
  const { t } = useTranslation();
  const { current } = useSources();
  const notifications = useNotifications();
  const id = file ? 'backup-restore' : 'backup-create';
  const zone = useSetting(timeZone);
  const format = useSetting(timeFormat);
  const [createdAt] = useState(Date.now);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const formId = useId();
  const mismatchId = useId();
  const passwordRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const summary = useQuery({
    queryKey: ['backup', 'summary'],
    queryFn: async () => {
      try {
        return await client.backup.summary();
      } catch (error) {
        notifications.inApp({ id, type: 'error', body: t('settings.advanced.data.summaryError') });
        throw error;
      }
    },
    enabled: !file,
    networkMode: 'always',
    retry: false,
    gcTime: 0,
  });
  const isReplacing = preview && (preview.current.providers > 0 || preview.current.settings > 0);
  const isMismatch = !file && !!confirm && password !== confirm;
  const canSubmit = !busy && backupPassword.safeParse(password).success && (!!file || (summary.isSuccess && password === confirm));
  useEffect(() => {
    if (preview) {
      cancelRef.current?.focus();
    }
  }, [preview]);

  async function submit() {
    if (!canSubmit) {
      return;
    }
    setBusy(true);
    try {
      if (!file) {
        const backup = await client.backup.create(password);
        downloadBackup(backup.archive, createdAt);
        notifications.inApp({ id, body: t('settings.advanced.data.created') });
        onClose();
      } else if (preview) {
        const { recoveryFile } = await client.backup.restore({ archive: preview.archive, revision: preview.revision, password });
        refreshWorkspace();
        notifications.inApp({
          id,
          body: t(recoveryFile ? 'settings.advanced.data.recovery' : 'settings.advanced.data.restored'),
        });
        onClose();
      } else {
        const archive = await file.text();
        const result = await client.backup.inspect({ archive, password });
        setPreview({ ...result, archive });
      }
    } catch (error) {
      const fallback = file
        ? (preview ? 'settings.advanced.data.restoreError' : 'settings.advanced.data.inspectError')
        : 'settings.advanced.data.backupError';
      const message = error instanceof ApiError ? errors[error.code] ?? fallback : fallback;
      notifications.inApp({ id, type: 'error', body: t(message) });
      setPreview(undefined);
    } finally {
      setBusy(false);
    }
  }

  const title = file
    ? (preview
        ? t(isReplacing ? 'settings.advanced.data.replaceTitle' : 'settings.advanced.data.setupTitle')
        : t('settings.advanced.data.unlockTitle'))
    : t('settings.advanced.data.createTitle');
  const action = file
    ? (preview
        ? t(busy ? 'settings.advanced.data.restoring' : (isReplacing ? 'settings.advanced.data.replace' : 'settings.advanced.data.restore'))
        : t(busy ? 'settings.advanced.data.verifying' : 'settings.advanced.data.preview'))
    : t(busy ? 'settings.advanced.data.creating' : 'settings.advanced.data.save');

  return (
    <Dialog
      open
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open && !busy) {
          onClose();
        }
      }}
    >
      <DialogContent
        className="
          max-h-[calc(100dvh-2rem)] max-w-100
          grid-rows-[auto_minmax(0,1fr)_auto]
        "
        initialFocus={passwordRef}
        closeLabel={t('common.close')}
        closeDisabled={busy}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {current && (
            <p
              className="text-xs wrap-anywhere text-muted-foreground"
            >
              {t('sources.target', { name: current.name })}
            </p>
          )}
        </DialogHeader>
        <div className="-m-1 flex min-w-0 flex-col gap-3 overflow-y-auto p-1">
          <div
            className="flex items-center gap-2.5 rounded-md bg-muted px-3 py-2"
          >
            <HugeiconsIcon icon={FileLockIcon} className="size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0 wrap-anywhere">
              <p className="font-mono font-medium">{file?.name ?? backupFilename(createdAt)}</p>
              {preview && (
                <p className="text-muted-foreground">
                  {`${createTimeFormatter(zone === 'system' ? undefined : zone, format)(preview.createdAt)} · Foundry ${preview.appVersion}`}
                </p>
              )}
            </div>
          </div>
          {!file && summary.isPending && <p role="status">{t('settings.advanced.data.loading')}</p>}
          {!file && summary.isError && (
            <Button variant="outline" disabled={summary.isFetching} onClick={() => void summary.refetch()}>
              {t('common.retry')}
            </Button>
          )}
          {!file && summary.isSuccess && <Summary summary={summary.data} />}
          {preview
            ? (
                <>
                  <Summary summary={preview.summary} current={isReplacing ? preview.current : undefined} />
                  {preview.removedProviders.length > 0 && (
                    <div className="wrap-anywhere">
                      <p className="font-medium text-destructive">{t('settings.advanced.data.removed')}</p>
                      <p>{preview.removedProviders.join(', ')}</p>
                    </div>
                  )}
                  {!isReplacing && <p>{t('settings.advanced.data.setupHint')}</p>}
                </>
              )
            : (
                <>
                  <form
                    id={formId}
                    className={file
                      ? undefined
                      : 'grid grid-cols-2 gap-x-3 gap-y-1.5'}
                    onSubmit={(event) => {
                      event.preventDefault();
                      void submit();
                    }}
                  >
                    <Field label={t('settings.advanced.data.password')}>
                      <PasswordInput
                        ref={passwordRef}
                        showLabel={t('settings.advanced.data.showPassword')}
                        hideLabel={t('settings.advanced.data.hidePassword')}
                        autoComplete={file ? 'current-password' : 'new-password'}
                        maxLength={1024}
                        value={password}
                        disabled={busy}
                        onChange={(event) => setPassword(event.target.value)}
                      />
                    </Field>
                    {!file && (
                      <Field label={t('settings.advanced.data.confirm')}>
                        <PasswordInput
                          showLabel={t('settings.advanced.data.showConfirmation')}
                          hideLabel={t('settings.advanced.data.hideConfirmation')}
                          aria-invalid={isMismatch || undefined}
                          aria-describedby={isMismatch ? mismatchId : undefined}
                          maxLength={1024}
                          disabled={busy}
                          value={confirm}
                          onChange={(event) => setConfirm(event.target.value)}
                        />
                      </Field>
                    )}
                    {isMismatch && (
                      <p
                        id={mismatchId}
                        className="col-span-full text-xs text-destructive"
                      >
                        {t('settings.advanced.data.mismatch')}
                      </p>
                    )}
                  </form>
                  <p className="text-muted-foreground">{t(file ? 'settings.advanced.data.unlockHint' : 'settings.advanced.data.passwordHint')}</p>
                </>
              )}
        </div>
        <DialogFooter>
          <Button ref={cancelRef} variant="outline" disabled={busy} onClick={() => onClose()}>
            {t('providers.cancel')}
          </Button>
          <Button
            key={preview ? 'restore' : 'password'}
            type={preview ? 'button' : 'submit'}
            form={preview ? undefined : formId}
            variant={isReplacing ? 'destructive' : 'default'}
            disabled={!canSubmit}
            aria-busy={busy}
            onClick={preview ? () => void submit() : undefined}
          >
            {busy && (
              <HugeiconsIcon
                icon={Loading02Icon}
                className="animate-spin"
                aria-hidden="true"
              />
            )}
            <span>{action}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useMutation } from '@tanstack/react-query';
import { FileInputIcon, LoaderCircleIcon, XIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { PasswordInput } from '@/components/password-input';
import { RequiredLabel } from '@/components/required-label';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { completeImport, importData, ImportRequestError } from './api';

import type { TranslationKey } from '@/i18n/resources';

export function ImportDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const { t } = useTranslation();
  const passphraseId = useId();
  const [passphrase, setPassphrase] = useState('');
  const mutation = useMutation({
    mutationFn: () => importData(file, passphrase),
    onSuccess: () => setPassphrase(''),
    onError: (error) => toast.error(t(errorKey(error))),
  });
  const completion = useMutation({
    mutationFn: (shouldApply: boolean) => completeImport({ apply: shouldApply, agentRevision: mutation.data!.agentRevision }),
    onSuccess: () => location.replace(`${location.pathname}${location.search}`),
    onError: (error) => toast.error(t(errorKey(error))),
  });
  const isPending = mutation.isPending || completion.isPending || completion.isSuccess;
  const hasChanged = completion.error instanceof ImportRequestError && completion.error.code === 'IMPORT_CHANGED';
  const close = () => {
    if (!isPending) {
      if (hasChanged) {
        location.replace(`${location.pathname}${location.search}`);
      } else if (mutation.isSuccess) {
        completion.mutate(false);
      } else {
        onClose();
      }
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent showCloseButton={false}>
        {mutation.isSuccess
          ? (
              <div className="flex flex-col gap-4" aria-busy={isPending}>
                <DialogHeader>
                  <DialogTitle>{t('dataImport.applyTitle')}</DialogTitle>
                  <DialogDescription>{t('dataImport.applyDescription')}</DialogDescription>
                </DialogHeader>
                {completion.isError && (
                  <p
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {t(errorKey(completion.error))}
                  </p>
                )}
                <DialogFooter>
                  <Button type="button" variant="ghost" disabled={isPending} onClick={close}>{t('dataImport.skipAgents')}</Button>
                  <Button type="button" disabled={isPending || hasChanged} onClick={() => completion.mutate(true)}>
                    {completion.isPending && (
                      <LoaderCircleIcon
                        className="animate-spin"
                      />
                    )}
                    <span>{t('dataImport.applyAgents')}</span>
                  </Button>
                </DialogFooter>
              </div>
            )
          : (
              <form
                className="flex flex-col gap-4"
                aria-busy={isPending}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (isPending) {
                    return;
                  }
                  if (passphrase) {
                    mutation.mutate();
                  }
                }}
              >
                <DialogHeader>
                  <DialogTitle>{t('dataImport.title')}</DialogTitle>
                  <DialogDescription className="break-all">{file.name}</DialogDescription>
                </DialogHeader>
                <div className="flex flex-col gap-2">
                  <RequiredLabel htmlFor={passphraseId}>
                    {t('dataImport.passphrase')}
                  </RequiredLabel>
                  <PasswordInput
                    id={passphraseId}
                    autoComplete="current-password"
                    required
                    value={passphrase}
                    disabled={isPending}
                    onChange={(event) => setPassphrase(event.target.value)}
                  />
                </div>
                <p className="text-xs text-muted-foreground">{t('dataImport.replaceWarning')}</p>
                <DialogFooter>
                  <Button type="button" variant="ghost" disabled={isPending} onClick={close}>{t('common.cancel')}</Button>
                  <Button type="submit" variant="destructive" disabled={isPending || !passphrase}>
                    {isPending ? <LoaderCircleIcon className="animate-spin" /> : <FileInputIcon />}
                    <span>{t('dataImport.replaceAction')}</span>
                  </Button>
                </DialogFooter>
              </form>
            )}
        <Button
          type="button"
          disabled={isPending}
          onClick={close}
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2"
        >
          <XIcon />
          <span className="sr-only">{t('a11y.close')}</span>
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function errorKey(error: unknown): TranslationKey {
  if (error instanceof ImportRequestError) {
    switch (error.code) {
      case 'IMPORT_CHANGED': { return 'dataImport.changed'; }
      case 'AGENT_APPLY_FAILED': { return 'dataImport.applyError'; }
      case 'INVALID_BACKUP': { return 'dataImport.invalidBackup'; }
      case 'INVALID_PASSPHRASE': { return 'dataImport.invalidPassphrase'; }
    }
  }
  return 'dataImport.error';
}

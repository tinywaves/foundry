import { DownloadIcon, LoaderCircleIcon, XIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { RequiredLabel } from '@/components/required-label';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export function ImportSkillUrlDialog({ isPending, onClose, onImport }: {
  isPending: boolean;
  onClose: () => void;
  onImport: (url: string) => void;
}) {
  const { t } = useTranslation();
  const urlId = useId();
  const [url, setUrl] = useState('');
  let isValid = false;
  try {
    const parsed = new URL(url.trim());
    isValid = ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password;
  } catch { /* Keep submit disabled until an HTTP(S) URL is entered. */ }

  function close() {
    if (!isPending) {
      onClose();
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="
          max-h-[calc(100vh-2rem)] overflow-y-auto
          sm:max-w-120
        "
      >
        <form
          className="flex flex-col gap-4"
          aria-busy={isPending}
          onSubmit={(event) => {
            event.preventDefault();
            if (isValid && !isPending) {
              onImport(url.trim());
            }
          }}
        >
          <DialogHeader className="pr-8">
            <DialogTitle>{t('skills.importUrl')}</DialogTitle>
            <DialogDescription>{t('skills.importUrlDescription')}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <RequiredLabel htmlFor={urlId}>{t('skills.url')}</RequiredLabel>
            <Input
              id={urlId}
              autoFocus
              required
              type="url"
              placeholder={t('skills.importUrlHint')}
              autoComplete="off"
              spellCheck={false}
              value={url}
              disabled={isPending}
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={isPending} onClick={close}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={!isValid || isPending}>
              {isPending ? <LoaderCircleIcon className="animate-spin" /> : <DownloadIcon />}
              <span>{t(isPending ? 'skills.importing' : 'skills.importSubmit')}</span>
            </Button>
          </DialogFooter>
        </form>
        <DialogClose
          disabled={isPending}
          render={(
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2"
            />
          )}
        >
          <XIcon />
          <span className="sr-only">{t('a11y.close')}</span>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

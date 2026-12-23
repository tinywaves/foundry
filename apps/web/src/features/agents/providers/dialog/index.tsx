import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '#components/ui/dialog';
import { client } from '../../../../app/client';
import { ProviderForm } from './provider-form';

export function ProviderDialog({ id, onClose }: { id?: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState<'icon' | 'save'>();
  const nameRef = useRef<HTMLInputElement>(null);
  const detail = useQuery({
    queryKey: ['providers', id],
    queryFn: () => client.providers.get(id!),
    enabled: Boolean(id),
    gcTime: 0,
    // Keep the form mounted while a previously hidden editor reloads its own details.
    placeholderData: (previous) => (previous?.id === id ? previous : undefined),
    networkMode: 'always',
    retry: false,
  });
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
          max-h-[calc(100dvh-2*var(--dialog-block-margin,1rem))] max-w-160
          grid-rows-[auto_minmax(0,1fr)]
        "
        closeLabel={t('common.close')}
        closeDisabled={!!busy}
        initialFocus={nameRef}
      >
        <DialogHeader>
          <DialogTitle>{t(id ? 'providers.edit' : 'providers.add')}</DialogTitle>
        </DialogHeader>
        {id && !detail.data
          ? (
              <div className="flex flex-col items-start gap-3">
                {detail.isPending
                  ? <p role="status" className="text-muted-foreground">{t('providers.loading')}</p>
                  : (
                      <>
                        <p role="alert" className="text-destructive">{t('providers.loadError')}</p>
                        <Button variant="outline" onClick={() => void detail.refetch()}>{t('common.retry')}</Button>
                      </>
                    )}
              </div>
            )
          : <ProviderForm nameRef={nameRef} provider={detail.data} onClose={onClose} setBusy={setBusy} busy={busy} />}
      </DialogContent>
    </Dialog>
  );
}

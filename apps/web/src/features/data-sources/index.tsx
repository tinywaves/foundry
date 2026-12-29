import { ApiError } from '@foundry/client';
import type { DataSource, SourceAction } from '@foundry/contracts';
import Settings01Icon from '@hugeicons/core-free-icons/Settings01Icon';
import Loading02Icon from '@hugeicons/core-free-icons/Loading02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { client, pageSource, queryClient } from '#app/data/client';
import { useSettings } from '#app/data/settings';
import { sourceQuery, useSources } from '#app/data/sources';
import { Button } from '#components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '#components/ui/dialog';
import { cn } from '#lib/utils';
import { useNotifications } from '../notifications/use-notifications';
import { connectionError, connectionNotificationId, sourceError } from './errors';
import { SourceList } from './source-list';
import { SourceMenu } from './source-menu';
import { sourceTypes } from './source-types';
import { CloudflareD1SQLiteDatabase, D1ConfigInfo } from './sources/cloudflare-d1-sqlite-database';
import { LocalSQLite } from './sources/local-sqlite';
import type { Panel } from './source-list';

const success = {
  add: 'sources.added',
  remove: 'sources.removed',
  edit: 'sources.saved',
} as const;

export function SourcePicker() {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const nameRef = useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState<Panel>();
  const [busy, setBusy] = useState(false);
  const { data, isFetching, refetch } = useSources();
  if (!data) {
    return <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>{t(isFetching ? 'settings.loading' : 'common.retry')}</Button>;
  }
  const isInvalid = data.problem === 'SOURCE_CONFIG';
  const entry = panel?.view === 'edit' ? panel.entry : undefined;
  const d1Entry = entry?.from === 'cloudflare-d1' ? entry : undefined;
  const configuringType = panel?.view === 'add' ? 'cloudflare-d1' : entry?.from;
  const isConfiguringD1 = configuringType === 'cloudflare-d1';
  const manage = () => setPanel({ view: 'manage' });
  async function edit(source: DataSource) {
    if (source.from === 'local-sqlite') {
      setPanel({ view: 'edit', entry: source });
      return;
    }
    setBusy(true);
    try {
      const detail = await client.sources.get(source.id);
      setPanel({ view: 'edit', entry: detail });
    } catch {
      notifications.inApp({ type: 'error', body: t('sources.loadFailed') });
    } finally {
      setBusy(false);
    }
  }
  async function run(input: SourceAction) {
    if (busy) {
      return;
    }
    const isTest = input.action === 'test' || input.action === 'test-config';
    const isEdit = input.action === 'edit' && !!d1Entry;
    const isConnectionAction = isTest || isEdit || input.action === 'add';
    const notificationId = isConnectionAction ? connectionNotificationId : `sources-${input.action}`;
    setBusy(true);
    try {
      const status = await client.sources.execute(input);
      if (input.action === 'switch' || input.action === 'repair'
        || (isEdit && input.id === data?.active && (input.changes.accountId || input.changes.databaseId || input.changes.apiToken))) {
        location.reload();
        return;
      }
      queryClient.setQueryData(sourceQuery.queryKey, status);
      if (!isTest) {
        manage();
      }
      notifications.inApp({ id: notificationId, body: t(isTest ? 'sources.tested' : success[input.action]) });
    } catch (error) {
      let body: string;
      if (isConnectionAction) {
        const key = isTest ? 'sources.testFailed' : (isEdit ? 'sources.editFailed' : 'sources.addFailed');
        const isLocal = input.action === 'test' && input.id === 'local';
        body = t(key, { reason: connectionError(error, t, isLocal) });
      } else {
        const message = error instanceof ApiError ? sourceError(error.code) : undefined;
        body = t(message ?? 'sources.failed');
      }
      notifications.inApp({ id: notificationId, type: 'error', body });
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {isInvalid
        ? <Button variant="outline" onClick={() => setPanel({ view: 'repair' })}>{t('sources.repair')}</Button>
        : (
            <div className="flex items-center gap-1.5">
              <SourceMenu
                status={data}
                disabled={busy}
                onSwitch={(id) => void run({ action: 'switch', id })}
                onAdd={() => setPanel({ view: 'add' })}
              />
              <Button size="icon" variant="outline" disabled={busy} aria-label={t('sources.manage')} aria-haspopup="dialog" onClick={manage}>
                <HugeiconsIcon
                  icon={busy ? Loading02Icon : Settings01Icon}
                  className={busy
                    ? 'animate-spin'
                    : undefined}
                  aria-hidden="true"
                />
              </Button>
            </div>
          )}
      {panel && (
        <Dialog
          open
          disablePointerDismissal
          onOpenChange={(value) => {
            if (!value && !busy) {
              setPanel(undefined);
            }
          }}
        >
          <DialogContent
            className={cn(
              'max-h-[calc(100dvh-2rem)] transition-none',
              panel.view === 'manage'
                ? 'max-w-lg grid-rows-[auto_minmax(0,1fr)]'
                : 'max-w-md grid-rows-[auto_minmax(0,1fr)_auto]',
            )}
            closeLabel={t('common.close')}
            closeDisabled={busy}
            initialFocus={isConfiguringD1 ? nameRef : undefined}
          >
            <DialogHeader className="flex-row items-center gap-1.5 pr-6">
              <DialogTitle>
                {configuringType ? t('sources.configure', { name: sourceTypes[configuringType].name }) : t(`sources.${panel.view}`)}
              </DialogTitle>
              {isConfiguringD1 && <D1ConfigInfo />}
              {busy && (
                <HugeiconsIcon
                  icon={Loading02Icon}
                  className="size-4 shrink-0 animate-spin"
                  aria-hidden="true"
                />
              )}
            </DialogHeader>
            {panel.view === 'manage' && <SourceList status={data} busy={busy} open={setPanel} edit={edit} run={run} />}
            {isConfiguringD1 && (
              <CloudflareD1SQLiteDatabase entry={d1Entry} nameRef={nameRef} busy={busy} cancel={manage} run={run} />
            )}
            {entry?.from === 'local-sqlite' && (
              <LocalSQLite entry={entry} busy={busy} cancel={manage} run={run} />
            )}
            {panel.view === 'repair' && (
              <>
                <p
                  className="
                    overflow-auto text-sm wrap-anywhere text-muted-foreground
                  "
                >
                  {t('sources.repairHint')}
                </p>
                <DialogFooter>
                  <Button variant="ghost" disabled={busy} onClick={() => setPanel(undefined)}>{t('providers.cancel')}</Button>
                  <Button variant="destructive" disabled={busy} onClick={() => void run({ action: 'repair' })}>
                    {t('sources.repair')}
                  </Button>
                </DialogFooter>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

export function SourceBoundary({ children }: { children: ReactNode }) {
  const { error, refetch, isFetching } = useSettings();
  const { t } = useTranslation();
  const code = error instanceof ApiError ? error.code : '';
  if (!error || (!code.startsWith('SOURCE_') && (!pageSource || pageSource === 'local'))) {
    return children;
  }
  return (
    <main className="grid h-dvh place-items-center p-6">
      <div className="flex max-w-md flex-col gap-4">
        <h1 className="text-lg font-medium">{t('sources.title')}</h1>
        <p className="text-sm text-muted-foreground">{t(sourceError(code) ?? 'sources.unavailable')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <SourcePicker />
          <Button disabled={isFetching} onClick={() => code === 'SOURCE_CHANGED' ? location.reload() : void refetch()}>{t('common.retry')}</Button>
        </div>
      </div>
    </main>
  );
}

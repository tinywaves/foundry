import { backupLimit } from '@foundry/contracts';
import Download01Icon from '@hugeicons/core-free-icons/Download01Icon';
import Upload01Icon from '@hugeicons/core-free-icons/Upload01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SourcePicker } from '../../../../../data-sources';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { useNotifications } from '../../../../../notifications/use-notifications';
import { SettingsCard } from '../../../../shared/settings-card';
import { SettingsRow } from '../../../../shared/settings-row';
import { BackupDialog } from './backup-dialog';

export function Data() {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const pickerRef = useRef<HTMLInputElement>(null);
  const [dialog, setDialog] = useState<'create' | File>();
  return (
    <SettingsCard title="settings.advanced.data.title">
      <SettingsRow
        title="sources.title"
        description="sources.description"
        control={<SourcePicker />}
      />
      <SettingsRow
        title="settings.advanced.data.backup"
        description="settings.advanced.data.backupDescription"
        control={(
          <Button
            variant="outline"
            aria-haspopup="dialog"
            onClick={() => setDialog('create')}
          >
            <HugeiconsIcon icon={Upload01Icon} aria-hidden="true" />
            {t('settings.advanced.data.create')}
          </Button>
        )}
      />
      <SettingsRow
        title="settings.advanced.data.restore"
        description="settings.advanced.data.restoreDescription"
        control={(
          <>
            <Input
              ref={pickerRef}
              type="file"
              className="hidden"
              accept=".foundry"
              aria-label={t('settings.advanced.data.choose')}
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (!file) {
                  return;
                }
                if (file.size === 0 || file.size > backupLimit) {
                  notifications.inApp({ id: 'backup-restore', type: 'error', body: t('settings.advanced.data.fileError') });
                  return;
                }
                setDialog(file);
              }}
            />
            <Button variant="outline" aria-haspopup="dialog" onClick={() => pickerRef.current?.click()}>
              <HugeiconsIcon icon={Download01Icon} aria-hidden="true" />
              {t('settings.advanced.data.choose')}
            </Button>
          </>
        )}
      />
      {dialog && (
        <BackupDialog
          file={dialog === 'create' ? undefined : dialog}
          onClose={() => setDialog(undefined)}
        />
      )}
    </SettingsCard>
  );
}

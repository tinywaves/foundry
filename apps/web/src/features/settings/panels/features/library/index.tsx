import { inAppEnabled, parseModelSelection, sitesModel } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '#app/data/settings';
import { ModelSelector } from '#components/model-selector/index';
import { Button } from '#components/ui/button';
import { SettingsCard } from '../../../shared/settings-card';
import { SettingsRow } from '../../../shared/settings-row';
import { useSaveSetting } from '../../../shared/use-save-setting';

export function LibraryPanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  if (query.isPending) {
    return <p role="status" className="text-muted-foreground">{t('settings.loading')}</p>;
  }
  if (!query.data) {
    return (
      <div className="flex items-center justify-between gap-4">
        <p role="alert" className="text-destructive">{t('settings.loadError')}</p>
        <Button variant="outline" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  const value = query.data[sitesModel];
  return (
    <SettingsCard title="shell.navigation.sites">
      <SettingsRow
        title="settings.library.model"
        description="settings.library.description"
        control={(
          <ModelSelector
            label={t('settings.library.model')}
            value={parseModelSelection(value)}
            isSaving={save.isPending}
            onChange={(next) => {
              if (!next) {
                save.mutate({ key: sitesModel, reset: true });
                return;
              }
              const selection = `${next.providerId}:${next.modelId}`;
              if (selection !== value) {
                save.mutate({ key: sitesModel, value: selection });
              }
            }}
          />
        )}
        detail={save.isError && query.data[inAppEnabled] === 'off' && (
          <p role="alert" className="text-destructive">{t('settings.saveError')}</p>
        )}
      />
    </SettingsCard>
  );
}

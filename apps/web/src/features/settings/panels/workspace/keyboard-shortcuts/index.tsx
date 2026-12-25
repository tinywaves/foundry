import { toggleSidebarShortcut } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSettings } from '#app/data/settings';
import { Button } from '#components/ui/button';
import { SettingsCard } from '../../../shared/settings-card';
import { ToggleSidebar } from './toggle-sidebar';

export function ShortcutsPanel() {
  const { t } = useTranslation();
  const query = useSettings();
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
  return (
    <SettingsCard>
      <ToggleSidebar value={query.data[toggleSidebarShortcut]} />
    </SettingsCard>
  );
}

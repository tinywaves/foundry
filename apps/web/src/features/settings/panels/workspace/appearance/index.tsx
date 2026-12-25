import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { useSettings } from '../../../../../app/settings';
import { DefaultCard } from './default';
import { Typography } from './typography';

export function AppearancePanel() {
  const { t } = useTranslation();
  const settings = useSettings();
  if (settings.isPending) {
    return <p role="status" className="text-muted-foreground">{t('settings.loading')}</p>;
  }
  if (!settings.data) {
    return (
      <div className="flex items-center justify-between gap-4">
        <p role="alert" className="text-destructive">{t('settings.loadError')}</p>
        <Button variant="outline" disabled={settings.isFetching} onClick={() => void settings.refetch()}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <DefaultCard />
      <Typography />
    </div>
  );
}

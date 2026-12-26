import { betaUpdates } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { useSetting } from '#app/data/settings';
import { Switch } from '#components/ui/switch';
import { useUpdates } from '../../../../updates/use-updates';
import { SettingsCard } from '../../../shared/settings-card';
import { SettingsRow } from '../../../shared/settings-row';
import { useSaveSetting } from '../../../shared/use-save-setting';

export function SoftwareUpdate() {
  const { t } = useTranslation();
  const update = useUpdates();
  const beta = useSetting(betaUpdates);
  const save = useSaveSetting();
  if (!update) {
    return null;
  }
  return (
    <SettingsCard title="updates.title">
      <SettingsRow
        title="updates.beta"
        description="updates.betaDescription"
        control={(
          <Switch
            aria-label={t('updates.beta')}
            checked={beta === 'on'}
            disabled={update.state.status === 'updating' || save.isPending}
            onCheckedChange={(checked) => save.mutate({ key: betaUpdates, value: checked ? 'on' : 'off' })}
          />
        )}
      />
    </SettingsCard>
  );
}

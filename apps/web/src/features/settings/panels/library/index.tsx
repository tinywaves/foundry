import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { parseModelSelection, sitesModel } from '@foundry/contracts';
import * as stylex from '@stylexjs/stylex';
import { BoxesIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSettings } from '../../../../app/settings';
import { ModelSelector } from '../../../../components/model-selector';
import { SettingsCard } from '../../shared/settings-card';
import { SettingsRow } from '../../shared/settings-row';
import { useSaveSetting } from '../../shared/use-save-setting';

const styles = stylex.create({
  modelSelector: {
    minWidth: {
      'default': null,
      '@media (max-width: 640px)': 'min(280px, 100cqi - 2 * var(--spacing-4))',
    },
    maxWidth: {
      'default': 'calc(100cqi - 240px)',
      '@container settings-panel (max-width: 480px)': 'calc(100cqi - 2 * var(--spacing-4))',
    },
  },
});

export function LibraryPanel() {
  const { t } = useTranslation();
  const query = useSettings();
  const save = useSaveSetting();
  if (query.isPending) {
    return <Text role="status">{t('settings.loading')}</Text>;
  }
  if (!query.data) {
    return (
      <VStack gap={2}>
        <Text role="alert">{t('settings.loadError')}</Text>
        <Button label={t('common.retry')} isLoading={query.isFetching} onClick={() => void query.refetch()} />
      </VStack>
    );
  }
  const value = query.data[sitesModel];
  return (
    <SettingsCard title="shell.navigation.sites">
      <SettingsRow
        icon={BoxesIcon}
        title="settings.library.model"
        description="settings.library.description"
        control={(
          <ModelSelector
            label={t('settings.library.model')}
            xstyle={styles.modelSelector}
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
      />
    </SettingsCard>
  );
}

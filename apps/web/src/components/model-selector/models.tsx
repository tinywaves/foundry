import { IconButton } from '@astryxdesign/core/IconButton';
import { CheckIndicator } from '@astryxdesign/core/Indicator';
import { ListItem } from '@astryxdesign/core/List';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { RefreshCwIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Column } from './column';
import { styles } from './index.stylex';
import { useActiveProviderModels } from './use-provider-models';

export function Models({ providerId, selected, onSelect }: {
  providerId: string;
  selected?: string;
  onSelect: (modelId: string) => void;
}) {
  const { t } = useTranslation();
  const query = useActiveProviderModels(providerId);
  const models = query.data?.models ?? [];
  return (
    <Column
      title={t('providers.models')}
      status={models.length === 0 && (
        <VStack padding={2}>
          <Text type="supporting" color="secondary" role="status">
            {t(query.isPending ? 'providers.loadingModels' : 'modelSelector.noModels')}
          </Text>
        </VStack>
      )}
      shouldAnimate
      action={(
        <IconButton
          icon={<RefreshCwIcon size={14} />}
          label={t(query.isFetching ? 'providers.loadingModels' : 'providers.refreshModels')}
          size="sm"
          variant="ghost"
          isLoading={query.isFetching}
          onClick={() => void query.refetch()}
        />
      )}
    >
      {models.length > 0 && models.map(({ modelId, name }) => (
        <ListItem
          key={modelId}
          xstyle={styles.item}
          label={name}
          endContent={selected === modelId && <CheckIndicator state="checked" size="sm" />}
          onClick={() => onSelect(modelId)}
        />
      ))}
    </Column>
  );
}

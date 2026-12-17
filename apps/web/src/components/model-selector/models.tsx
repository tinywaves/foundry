import { IconButton } from '@astryxdesign/core/IconButton';
import { CheckIndicator } from '@astryxdesign/core/Indicator';
import { ListItem } from '@astryxdesign/core/List';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { ProviderSummary } from '@foundry/contracts';
import { RefreshCwIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Column } from './column';
import { styles } from './index.stylex';
import { useActiveProviderModels } from './use-provider-models';

export function Models({ provider, selected, onSelect, onBack }: {
  provider: ProviderSummary;
  onBack?: () => void;
  selected?: string;
  onSelect: (modelId: string) => void;
}) {
  const { t } = useTranslation();
  const query = useActiveProviderModels(provider.id);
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
      onBack={onBack}
      subtitle={onBack ? provider.name : undefined}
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
          label={(
            <HStack gap={2} align="center">
              <Text xstyle={[styles.text, name !== modelId && styles.modelName]}>{name}</Text>
              {name !== modelId && (
                <Text type="supporting" color="secondary" xstyle={styles.text}>{modelId}</Text>
              )}
            </HStack>
          )}
          endContent={selected === modelId && <CheckIndicator state="checked" size="sm" />}
          onClick={() => onSelect(modelId)}
        />
      ))}
    </Column>
  );
}

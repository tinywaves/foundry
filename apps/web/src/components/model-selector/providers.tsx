import { Avatar } from '@astryxdesign/core/Avatar';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { ListItem } from '@astryxdesign/core/List';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { ProviderSummary } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';
import { Column } from './column';
import { styles } from './index.stylex';

export function Providers({ providers, activeId, onSelect, onRetry, isFetching }: {
  providers: ProviderSummary[];
  activeId?: string;
  onRetry?: () => void;
  isFetching: boolean;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation();
  const title = t('shell.navigation.providers');
  if (onRetry || providers.length === 0) {
    return (
      <Column
        title={title}
        status={(
          <VStack gap={2} padding={2}>
            <Text role={onRetry ? 'alert' : 'status'} type="supporting" color="secondary">
              {t(onRetry ? 'providers.loadError' : 'modelSelector.noProviders')}
            </Text>
            {onRetry && <Button label={t('common.retry')} isLoading={isFetching} onClick={onRetry} />}
          </VStack>
        )}
      />
    );
  }
  return (
    <Column title={title} autoFocus>
      {providers.map(({ id, name, icon }) => (
        <ListItem
          key={id}
          xstyle={styles.item}
          isSelected={id === activeId}
          startContent={<Avatar src={icon ?? undefined} name={name} size={20} shape="rounded" tooltip={false} aria-hidden />}
          label={<Text xstyle={styles.text}>{name}</Text>}
          endContent={<Icon icon="chevronRight" size="sm" color="secondary" />}
          onClick={() => onSelect(id)}
        />
      ))}
    </Column>
  );
}

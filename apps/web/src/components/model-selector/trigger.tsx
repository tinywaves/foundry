import { Avatar } from '@astryxdesign/core/Avatar';
import type { ComplexSelectorRenderTriggerProps } from '@astryxdesign/core/ComplexSelector';
import { inputWrapperStyles } from '@astryxdesign/core/Field';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Spinner } from '@astryxdesign/core/Spinner';
import { HStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { ProviderSummary } from '@foundry/contracts';
import * as stylex from '@stylexjs/stylex';
import { useTranslation } from 'react-i18next';
import { styles } from './index.stylex';

export function Trigger({ triggerProps, xstyle, provider, hasSelection, isLoadingProviders, modelName, onClear }: {
  triggerProps: ComplexSelectorRenderTriggerProps;
  xstyle?: stylex.StyleXStyles;
  provider?: ProviderSummary;
  hasSelection: boolean;
  isLoadingProviders: boolean;
  modelName?: string;
  onClear: () => void;
}) {
  const { t } = useTranslation();
  const isBusy = Boolean(triggerProps['aria-busy']);
  const canClear = hasSelection && !isLoadingProviders && !isBusy;
  const placeholder = hasSelection ? 'modelSelector.unavailable' : 'modelSelector.select';
  return (
    <div {...stylex.props(styles.field, xstyle)}>
      <button
        {...triggerProps}
        type="button"
        {...stylex.props(inputWrapperStyles.base, styles.control, canClear && styles.withClear, isBusy && inputWrapperStyles.disabled)}
      >
        {provider && modelName
          ? (
              <>
                <Avatar src={provider.icon ?? undefined} name={provider.name} size={16} shape="rounded" tooltip={false} aria-hidden />
                <HStack as="span" gap={1} align="center" xstyle={styles.value}>
                  <Text as="span" color="secondary" xstyle={[styles.text, styles.provider]}>{provider.name}</Text>
                  <Text as="span" color="secondary"> / </Text>
                  <Text as="span" xstyle={styles.text}>{modelName}</Text>
                </HStack>
              </>
            )
          : <Text as="span" color="secondary">{t(isLoadingProviders ? 'providers.loading' : placeholder)}</Text>}
        {isBusy && <Spinner size="sm" aria-hidden />}
        {!isBusy && !canClear && (
          <Icon
            icon="chevronDown"
            size="sm"
            color="secondary"
            xstyle={[styles.chevron, triggerProps['aria-expanded'] && styles.open]}
          />
        )}
      </button>
      {canClear && (
        <IconButton
          variant="ghost"
          size="sm"
          label={t('modelSelector.clear')}
          icon={<Icon icon="close" size="sm" color="secondary" />}
          xstyle={styles.clear}
          onClick={onClear}
        />
      )}
    </div>
  );
}

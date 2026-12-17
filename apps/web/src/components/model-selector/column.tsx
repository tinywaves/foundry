import { useListFocus } from '@astryxdesign/core/hooks';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { List } from '@astryxdesign/core/List';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { styles } from './index.stylex';

export function Column({ title, subtitle, status, children, autoFocus, action, onBack, shouldAnimate }: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  shouldAnimate?: boolean;
  status?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  autoFocus?: boolean;
}) {
  const { t } = useTranslation();
  const backRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    backRef.current?.focus();
  }, []);
  const { listRef, focusFirst, handleKeyDown, handleFocus } = useListFocus<HTMLUListElement | HTMLOListElement>({
    itemSelector: 'button',
    hasRovingTabIndex: true,
  });
  const hasItems = Boolean(children);
  useLayoutEffect(() => {
    if (autoFocus && hasItems) {
      focusFirst();
    }
  }, [autoFocus, hasItems, focusFirst]);
  return (
    <VStack gap={0} xstyle={[styles.inset, shouldAnimate && styles.reveal]}>
      <HStack gap={2} align="center" paddingInline={2} xstyle={styles.heading}>
        {onBack && (
          <IconButton
            ref={backRef}
            icon={<Icon icon="chevronLeft" size="sm" />}
            label={t('modelSelector.back')}
            variant="ghost"
            size="sm"
            xstyle={styles.back}
            onClick={onBack}
          />
        )}
        <Text type="supporting" color="secondary" xstyle={styles.text}>
          {subtitle ? `${title} · ${subtitle}` : title}
        </Text>
        {action}
      </HStack>
      {status}
      {hasItems && (
        <List
          ref={listRef}
          aria-label={title}
          onKeyDown={handleKeyDown}
          onFocus={handleFocus}
          xstyle={styles.list}
        >
          {children}
        </List>
      )}
    </VStack>
  );
}

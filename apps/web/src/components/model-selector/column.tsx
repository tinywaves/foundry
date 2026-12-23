import { useListFocus } from '@astryxdesign/core/hooks';
import { List } from '@astryxdesign/core/List';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useLayoutEffect } from 'react';
import type { ReactNode } from 'react';
import { styles } from './index.stylex';

export function Column({ title, status, children, autoFocus, action, shouldAnimate }: {
  title: string;
  shouldAnimate?: boolean;
  status?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  autoFocus?: boolean;
}) {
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
        <Text type="supporting" color="secondary" xstyle={styles.text}>
          {title}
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

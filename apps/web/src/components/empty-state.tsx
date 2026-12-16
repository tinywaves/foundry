import { EmptyState as AstryxEmptyState } from '@astryxdesign/core/EmptyState';
import type { EmptyStateProps } from '@astryxdesign/core/EmptyState';
import { Icon } from '@astryxdesign/core/Icon';
import type { IconType } from '@astryxdesign/core/Icon';
import * as stylex from '@stylexjs/stylex';
import { InboxIcon } from 'lucide-react';

const styles = stylex.create({
  root: {
    minHeight: '100%',
    boxSizing: 'border-box',
  },
  illustration: {
    display: 'grid',
    placeItems: 'center',
    width: 124,
    height: 84,
  },
  card: {
    gridArea: '1 / 1',
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 50,
    height: 60,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border-emphasized)',
    backgroundColor: 'var(--color-background-card)',
    backgroundImage: 'linear-gradient(to bottom, color-mix(in srgb, var(--color-icon-secondary) 10%, transparent), transparent)',
    boxShadow: '0 2px 4px rgb(0 0 0 / 5%), 0 6px 16px rgb(0 0 0 / 4%)',
  },
  left: {
    transform: 'translate(-23px, 6px) rotate(-16deg) scale(0.9)',
    opacity: 0.5,
  },
  right: {
    transform: 'translate(23px, 6px) rotate(16deg) scale(0.9)',
    opacity: 0.5,
  },
});

type Props = Pick<EmptyStateProps, 'title' | 'description' | 'actions' | 'headingLevel'> & {
  icon?: IconType;
};

export function EmptyState({ icon = InboxIcon, ...props }: Props) {
  return (
    <AstryxEmptyState
      isCompact
      headingLevel={1}
      {...props}
      xstyle={styles.root}
      icon={(
        <div {...stylex.props(styles.illustration)}>
          <div {...stylex.props(styles.card, styles.left)} />
          <div {...stylex.props(styles.card, styles.right)} />
          <div {...stylex.props(styles.card)}>
            <Icon icon={icon} size="lg" color="secondary" />
          </div>
        </div>
      )}
    />
  );
}

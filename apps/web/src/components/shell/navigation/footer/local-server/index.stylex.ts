import * as stylex from '@stylexjs/stylex';

export const styles = stylex.create({
  value: {
    overflowWrap: 'anywhere',
    userSelect: 'text',
  },
  iconButton: {
    height: 'var(--spacing-6)',
    color: 'var(--color-icon-secondary)',
  },
  action: {
    gap: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-0-5)',
    fontWeight: 'var(--font-weight-normal)',
  },
});

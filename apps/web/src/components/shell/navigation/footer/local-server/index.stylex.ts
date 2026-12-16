import * as stylex from '@stylexjs/stylex';

export const styles = stylex.create({
  value: {
    overflowWrap: 'anywhere',
    userSelect: 'text',
  },
  iconButton: {
    height: { 'default': 'var(--spacing-6)', '@media (pointer: coarse)': 'var(--size-element-lg)' },
    color: 'var(--color-icon-secondary)',
  },
  action: {
    gap: 'var(--spacing-1)',
    paddingInline: 'var(--spacing-0-5)',
    fontWeight: 'var(--font-weight-normal)',
    minHeight: { 'default': null, '@media (pointer: coarse)': '44px' },
  },
});

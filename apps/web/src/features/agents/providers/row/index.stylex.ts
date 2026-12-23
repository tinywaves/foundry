import * as stylex from '@stylexjs/stylex';

export const styles = stylex.create({
  row: {
    gap: 'var(--spacing-3)',
  },
  content: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr)',
    rowGap: 'var(--spacing-0-5)',
  },
  metadata: {
    display: 'flex',
    columnGap: 'var(--spacing-3)',
    overflow: 'clip',
  },
  url: {
    minWidth: 0,
  },
  metadataItem: {
    'position': 'relative',
    'flexShrink': 0,
    'maxWidth': '100%',
    '::before': {
      content: '""',
      position: 'absolute',
      insetInlineStart: 'calc(var(--spacing-3) / -2 - 1px)',
      top: 'calc(50% - 1px)',
      width: 2,
      height: 2,
      borderRadius: '50%',
      backgroundColor: 'currentColor',
    },
  },
});

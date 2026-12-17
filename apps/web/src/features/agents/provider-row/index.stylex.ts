import * as stylex from '@stylexjs/stylex';

const compact = '@container provider-row (max-width: 36rem)';

export const styles = stylex.create({
  row: {
    containerType: 'inline-size',
    containerName: 'provider-row',
    gap: { 'default': 'var(--spacing-3)', '@media (max-width: 26rem)': 'var(--spacing-2)' },
  },
  mobileRow: {
    flexWrap: 'wrap',
    rowGap: 'var(--spacing-1-5)',
    paddingBlockEnd: 'var(--spacing-2)',
  },
  content: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    alignItems: 'center',
    rowGap: 'var(--spacing-0-5)',
  },
  metadata: {
    gridColumn: '1 / -1',
    display: 'flex',
    flexWrap: { default: 'nowrap', [compact]: 'wrap' },
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-0-5)',
    // Clip the separator before the first item on each wrapped line.
    overflow: 'clip',
  },
  url: {
    minWidth: 0,
    flexBasis: { default: 'auto', [compact]: '100%' },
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

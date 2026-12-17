import * as stylex from '@stylexjs/stylex';

const mobile = '@media (max-width: 640px)';
const reducedMotion = '@media (prefers-reduced-motion: reduce)';
const expandedWidth = 'min(560px, 100vw - 2 * var(--spacing-4))';
const reveal = stylex.keyframes({
  from: { opacity: 0, transform: 'translateX(var(--spacing-2))' },
  to: { opacity: 1, transform: 'translateX(0)' },
});

export const styles = stylex.create({
  field: {
    position: 'relative',
    width: 'fit-content',
    maxWidth: '100%',
  },
  control: {
    minHeight: 'var(--size-element-md)',
    cursor: 'pointer',
    textAlign: 'start',
    justifyContent: 'space-between',
    width: '100%',
    paddingInline: 'var(--spacing-3)',
    paddingBlock: 'calc(var(--spacing-1-5) - var(--border-width))',
  },
  chevron: {
    transitionProperty: 'transform',
    transitionDuration: { default: 'var(--duration-fast)', [reducedMotion]: '0s' },
  },
  open: {
    transform: 'rotate(180deg)',
  },
  withClear: {
    paddingInlineEnd: 'calc(var(--spacing-3) + var(--spacing-2) + var(--spacing-4))',
  },
  clear: {
    position: 'absolute',
    zIndex: 2,
    insetInlineEnd: 'var(--spacing-1-5)',
    top: '50%',
    marginTop: 'calc(-0.5 * var(--size-element-sm))',
  },
  value: {
    flexGrow: 1,
    minWidth: 0,
  },
  text: {
    display: 'block',
    minWidth: 0,
    whiteSpace: { default: 'normal', [mobile]: 'nowrap' },
    overflowWrap: 'anywhere',
    overflow: { default: 'visible', [mobile]: 'hidden' },
    textOverflow: { default: 'clip', [mobile]: 'ellipsis' },
  },
  modelName: {
    flexShrink: { default: 1, [mobile]: 0 },
    maxWidth: { default: null, [mobile]: '68%' },
  },
  provider: {
    flexShrink: { default: 1, [mobile]: 0 },
    maxWidth: { default: null, [mobile]: '45%' },
  },
  popup: {
    padding: 0,
    minWidth: '100%',
    // On mobile, let ComplexSelector's anchor width size both lists.
    width: { default: '224px', [mobile]: 'auto' },
    contain: { default: null, [mobile]: 'inline-size' },
    overflowX: 'hidden',
  },
  expanded: {
    width: expandedWidth,
    transitionProperty: 'width',
    transitionDuration: { default: 'var(--duration-fast-max)', [reducedMotion]: '0s' },
    transitionTimingFunction: 'var(--ease-standard)',
  },
  columns: {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 2fr) auto minmax(0, 3fr)',
    // Keep the rows at their final width while the panel opens.
    minWidth: expandedWidth,
  },
  reveal: {
    animationName: reveal,
    animationDuration: { default: 'var(--duration-fast)', [reducedMotion]: '0s' },
    animationTimingFunction: 'var(--ease-entrance)',
  },
  inset: {
    paddingBlock: 'var(--spacing-1)',
    paddingInline: 'calc(var(--spacing-1) + var(--border-width))',
    minWidth: 0,
  },
  heading: {
    height: { default: 'var(--size-element-sm)', [mobile]: 'var(--size-element-md)' },
  },
  back: {
    marginInlineStart: 'calc(-1 * var(--spacing-2))',
  },
  list: {
    rowGap: 0,
    maxHeight: 'min(8 * var(--size-element-md), 40dvh)',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  item: {
    paddingBlock: 'var(--spacing-1-5)',
  },
});

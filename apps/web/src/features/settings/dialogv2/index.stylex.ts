// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import * as stylex from '@stylexjs/stylex';

export const styles = stylex.create({
  panel: {
    containerType: 'inline-size',
  },
  sideNav: {
    flexShrink: 0,
  },
  sideNavSection: {
    paddingBlock: 'var(--spacing-2)',
  },
  closeAnchor: {
    position: 'sticky',
    insetBlockStart: 0,
    zIndex: 1,
    height: 0,
  },
  closeBacking: {
    display: 'flex',
    backgroundColor: 'var(--color-background-surface)',
    borderRadius: 'var(--radius-element)',
  },
});

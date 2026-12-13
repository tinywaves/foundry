// Copyright (c) Meta Platforms, Inc. and affiliates.

import * as stylex from '@stylexjs/stylex';

export const styles = stylex.create({
  sidebar: {
    height: '100%',
  },
  floatingSidebar: {
    position: 'fixed',
    insetBlock: 0,
    left: 0,
    zIndex: 1,
    backgroundColor: 'var(--color-background-surface)',
    boxShadow: '4px 0 16px rgb(0 0 0 / 12%)',
  },
  edge: {
    position: 'absolute',
    insetBlock: 0,
    left: 0,
    width: 6,
    padding: 0,
    borderWidth: 0,
    backgroundColor: {
      'default': null,
      ':focus-visible': 'var(--color-border)',
    },
  },
  desktopNav: {
    boxShadow: 'inset -1px 0 0 var(--color-border)',
  },
  // SideNav adds padding to its pinned regions and the scroll area.
  desktopDivider: {
    marginBlockEnd: 'calc(-1 * var(--spacing-2))',
  },
  collapseButton: {
    marginInline: 'var(--spacing-0-5)',
  },
});

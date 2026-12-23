// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import * as stylex from '@stylexjs/stylex';

export const row = stylex.create({
  panel: {
    containerType: 'inline-size',
  },
  textColumn: {
    maxWidth: 420,
  },
  control: {
    flexShrink: 0,
  },
});

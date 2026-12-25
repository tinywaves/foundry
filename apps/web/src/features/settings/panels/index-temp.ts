// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { BookOpenIcon } from '@heroicons/react/24/outline';
import { LibraryPanel } from './library';

export const libraryPanel = {
  module: 'features',
  id: 'library',
  label: 'shell.navigation.library',
  description: 'settings.library.summary',
  icon: BookOpenIcon,
  component: LibraryPanel,
} as const;

export type PanelConfig = typeof libraryPanel;

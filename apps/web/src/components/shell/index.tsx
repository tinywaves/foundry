// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { AppShell } from '@astryxdesign/core/AppShell';
import type { ReactNode } from 'react';
import { Navigation } from './navigation';
import './titlebar.css';

export default function Shell({ children }: { children: ReactNode }) {
  return (
    <AppShell variant="wash" contentPadding={0} mobileNav={{ breakpoint: 'none' }} sideNav={<Navigation />}>
      {children}
    </AppShell>
  );
}

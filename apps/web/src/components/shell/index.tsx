// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { AppShell } from '@astryxdesign/core/AppShell';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Navigation } from './navigation';
import { LocalServerDialog } from './navigation/footer';
import './titlebar.css';

export default function Shell({ children }: { children: ReactNode }) {
  const [serverOpen, setServerOpen] = useState(false);
  return (
    <>
      <AppShell variant="wash" contentPadding={0} sideNav={<Navigation onOpenServer={() => setServerOpen(true)} />}>
        <Layout
          height="fill"
          contentWidth={768}
          content={<LayoutContent className="shell-content" padding={6}>{children}</LayoutContent>}
        />
      </AppShell>
      {serverOpen && <LocalServerDialog onClose={() => setServerOpen(false)} />}
    </>
  );
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { AppShell } from '@astryxdesign/core/AppShell';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { ConnectivityButton } from './connectivity-button';
import { Navigation } from './navigation';
import './titlebar.css';

export default function Shell() {
  return (
    <AppShell variant="wash" contentPadding={0} sideNav={<Navigation />}>
      <Layout
        height="fill"
        contentWidth={768}
        content={(
          <LayoutContent className="shell-content" padding={6}>
            <ConnectivityButton />
          </LayoutContent>
        )}
      />
    </AppShell>
  );
}

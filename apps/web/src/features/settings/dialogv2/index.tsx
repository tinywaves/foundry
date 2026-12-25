// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { useId } from 'react';
import { Navigate, useLocation, useParams, useNavigate } from 'react-router';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Layout } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/VStack';
import { libraryPanel } from '../panels/index-temp';
import { SettingsContentPane } from './content-pane';
import { SettingsSideNav } from './side-nav';

const dialogHeight = 'min(800px, calc(100dvh - 2 * var(--dialog-block-margin, 1rem)))';

export function SettingsDialog() {
  const titleId = useId();
  const { module, panel } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  function close() {
    void navigate(state?.background ?? '/', { replace: true });
  }
  if (module !== libraryPanel.module || panel !== libraryPanel.id) {
    return <Navigate to={`/settings/${libraryPanel.module}/${libraryPanel.id}`} replace />;
  }
  return (
    <Dialog
      isOpen
      onOpenChange={(open) => {
        if (!open) {
          close();
        }
      }}
      purpose="form"
      width={1120}
      maxHeight={dialogHeight}
      padding={0}
      aria-labelledby={titleId}
    >
      <VStack height={dialogHeight}>
        <Layout
          start={<SettingsSideNav titleId={titleId} />}
          content={<SettingsContentPane panel={libraryPanel} onClose={close} />}
        />
      </VStack>
    </Dialog>
  );
}

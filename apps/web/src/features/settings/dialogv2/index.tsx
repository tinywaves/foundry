// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { useId } from 'react';
import { Navigate, useLocation, useParams, useNavigate } from 'react-router';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Layout } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/VStack';
import { panelPath, PANEL_GROUPS } from '../panels/index-temp';
import type { PanelId } from '../panels/index-temp';
import { SettingsContentPane } from './content-pane';
import { SettingsSideNav } from './side-nav';

const dialogHeight = 'min(800px, calc(100dvh - 2 * var(--dialog-block-margin, 1rem)))';

export function SettingsDialog() {
  const titleId = useId();
  const { module, panel } = useParams();
  const active = PANEL_GROUPS
    .find((group) => group.id === module)
    ?.panels
    .find((item) => item.id === panel);
  const navigate = useNavigate();
  const { state } = useLocation();
  function selectPanel(id: PanelId) {
    if (active?.id !== id) {
      void navigate(panelPath(id), { state });
    }
  }
  function close() {
    void navigate(state?.background ?? '/', { replace: true });
  }
  if (!active) {
    return <Navigate to={panelPath(PANEL_GROUPS[0].panels[0].id)} replace />;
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
          start={(
            <SettingsSideNav
              titleId={titleId}
              activePanel={active.id}
              onSelectPanel={selectPanel}
            />
          )}
          content={<SettingsContentPane panel={active} onClose={close} />}
        />
      </VStack>
    </Dialog>
  );
}

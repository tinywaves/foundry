// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { useId } from 'react';
import { Navigate, useLocation, useParams, useNavigate } from 'react-router';
import { Dialog } from '@astryxdesign/core/Dialog';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Layout } from '@astryxdesign/core/Layout';
import { VStack } from '@astryxdesign/core/VStack';
import { panelPath, PANEL_GROUPS } from '../panels';
import type { PanelId } from '../panels';
import { useSettingsSearch } from '../search/use-settings-search';
import { SettingsContentPane } from './content-pane';
import { SettingsNarrowShell } from './narrow-shell';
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
  const isNarrow = useMediaQuery('(max-width: 640px)');
  const search = useSettingsSearch(selectPanel);
  function selectPanel(id: PanelId) {
    search.setQuery('');
    if (active?.id !== id) {
      void navigate(panelPath(id), { state });
    }
  }
  function close() {
    void navigate(state?.background ?? '/', { replace: true });
  }
  if (!active) {
    return <Navigate to={panelPath('appearance')} replace />;
  }
  const props = { titleId, search, activePanel: active.id, onSelectPanel: selectPanel };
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
        {isNarrow
          ? <SettingsNarrowShell {...props} onClose={close} />
          : (
              <Layout
                start={<SettingsSideNav {...props} />}
                content={<SettingsContentPane panel={active.id} onClose={close} />}
              />
            )}
      </VStack>
    </Dialog>
  );
}

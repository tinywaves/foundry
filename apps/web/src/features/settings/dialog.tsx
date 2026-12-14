// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { useId } from 'react';
import { Navigate, useParams, useNavigate } from 'react-router';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Button } from '@astryxdesign/core/Button';
import { Heading, Text } from '@astryxdesign/core/Text';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { useMediaQuery } from '@astryxdesign/core/hooks';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { StackItem } from '@astryxdesign/core/Stack';
import { Divider } from '@astryxdesign/core/Divider';
import * as stylex from '@stylexjs/stylex';
import { row } from './row-styles';
import { panelConfig, panelPath, PANELS, PANEL_GROUPS } from './panels';
import type { PanelId } from './panels';
import { SettingsSearchInput, SettingsSearchResults } from './search';
import { useSettingsSearch } from './use-settings-search';
import type { SettingsSearch } from './use-settings-search';
import { NotificationsPanel } from './notifications';
import { AppearancePanel } from './appearance';

const dialogHeight = 'min(800px, calc(100dvh - 2 * var(--dialog-block-margin, 1rem)))';

const styles = stylex.create({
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
function SettingsPanelBody({ panel }: { panel: PanelId }) {
  if (panel === 'notifications') {
    return <NotificationsPanel />;
  }
  return panel === 'appearance'
    ? <AppearancePanel />
    : <Text color="secondary">No settings available yet.</Text>;
}
function SettingsSideNav({
  titleId,
  search,
  activePanel,
  onSelectPanel,
}: {
  titleId: string;
  search: SettingsSearch;
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
}) {
  return (
    <SideNav
      aria-label="Settings sections"
      xstyle={styles.sideNav}
      header={(
        <HStack gap={2} align="center" paddingInline={2} minHeight={32}>
          <Heading level={4} accessibilityLevel={1} id={titleId}>
            Settings
          </Heading>
        </HStack>
      )}
      topContent={<SettingsSearchInput search={search} />}
    >
      {search.isActive
        ? (
            <SettingsSearchResults
              results={search.results}
              activeIndex={search.activeIndex}
              onActiveIndexChange={search.setActiveIndex}
              onSelect={(setting) => onSelectPanel(setting.panel)}
            />
          )
        : (
            PANEL_GROUPS.map((group) => (
              <SideNavSection
                key={group.label}
                title={group.label}
                xstyle={styles.sideNavSection}
              >
                {group.panels.map((panel) => (
                  <SideNavItem
                    key={panel.id}
                    label={panel.label}
                    icon={<Icon icon={panel.icon} size="sm" color="primary" />}
                    isSelected={panel.id === activePanel}
                    onClick={() => onSelectPanel(panel.id)}
                  />
                ))}
              </SideNavSection>
            ))
          )}
    </SideNav>
  );
}
function SettingsPanelHeading({ panel }: { panel: PanelId }) {
  const config = panelConfig(panel);
  return (
    <VStack gap={0.5}>
      <Heading level={2}>{config.label}</Heading>
      <Text type="supporting" color="secondary">
        {config.description}
      </Text>
    </VStack>
  );
}
function SettingsContentPane({
  panel,
  onClose,
}: {
  panel: PanelId;
  onClose: () => void;
}) {
  return (
    <LayoutContent isScrollable padding={4}>
      <HStack width="100%" justify="end" xstyle={styles.closeAnchor}>
        <HStack xstyle={styles.closeBacking}>
          <IconButton
            label="Close"
            variant="ghost"
            size="sm"
            icon={<Icon icon="close" size="sm" />}
            onClick={onClose}
          />
        </HStack>
      </HStack>
      <VStack gap={4} xstyle={row.panel}>
        <HStack gap={2} align="start">
          <StackItem size="fill">
            <SettingsPanelHeading panel={panel} />
          </StackItem>
          <VStack aria-hidden="true" width={32} />
        </HStack>
        <SettingsPanelBody key={panel} panel={panel} />
      </VStack>
    </LayoutContent>
  );
}
function SettingsPanelTabs({
  activePanel,
  onSelectPanel,
}: {
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
}) {
  return (
    <HStack
      as="nav"
      aria-label="Settings sections"
      gap={1}
      wrap="nowrap"
      isScrollable
      paddingInline={3}
      paddingBlock={2}
    >
      {PANELS.map((panel) => (
        <Button
          key={panel.id}
          label={panel.label}
          icon={<Icon icon={panel.icon} size="sm" />}
          variant={panel.id === activePanel ? 'secondary' : 'ghost'}
          size="sm"
          onClick={() => onSelectPanel(panel.id)}
        />
      ))}
    </HStack>
  );
}
function SettingsNarrowShell({
  titleId,
  search,
  activePanel,
  onSelectPanel,
  onClose,
}: {
  titleId: string;
  search: SettingsSearch;
  activePanel: PanelId;
  onSelectPanel: (panel: PanelId) => void;
  onClose: () => void;
}) {
  return (
    <VStack gap={0} height="100%">
      <HStack gap={2} align="center" paddingInline={3} paddingBlock={3}>
        <StackItem size="fill">
          <Text type="label" as="h1" id={titleId}>
            Settings
          </Text>
        </StackItem>
        <IconButton
          label="Close"
          variant="ghost"
          size="sm"
          icon={<Icon icon="close" size="sm" />}
          onClick={onClose}
        />
      </HStack>
      <Divider />
      <VStack paddingInline={3} paddingBlock={2}>
        <SettingsSearchInput search={search} />
      </VStack>
      {search.isActive
        ? (
            <VStack paddingInline={3} isScrollable>
              <SettingsSearchResults
                results={search.results}
                activeIndex={search.activeIndex}
                onActiveIndexChange={search.setActiveIndex}
                onSelect={(setting) => onSelectPanel(setting.panel)}
              />
            </VStack>
          )
        : (
            <>
              <SettingsPanelTabs
                activePanel={activePanel}
                onSelectPanel={onSelectPanel}
              />
              <Divider />
              <StackItem size="fill">
                <VStack
                  gap={4}
                  padding={4}
                  isScrollable
                  height="100%"
                  xstyle={row.panel}
                >
                  <SettingsPanelHeading panel={activePanel} />
                  <SettingsPanelBody
                    panel={activePanel}
                  />
                </VStack>
              </StackItem>
            </>
          )}
    </VStack>
  );
}
export function SettingsDialog() {
  const titleId = useId();
  const { module, panel } = useParams();
  const active = PANEL_GROUPS
    .find((group) => group.id === module)
    ?.panels
    .find((item) => item.id === panel);
  const navigate = useNavigate();
  const isNarrow = useMediaQuery('(max-width: 640px)');
  const search = useSettingsSearch(selectPanel);
  function selectPanel(id: PanelId) {
    search.setQuery('');
    if (active?.id !== id) {
      void navigate(panelPath(id));
    }
  }
  function close() {
    void navigate('/', { replace: true });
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

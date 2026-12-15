// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { HStack } from '@astryxdesign/core/HStack';
import { Icon } from '@astryxdesign/core/Icon';
import { IconButton } from '@astryxdesign/core/IconButton';
import { LayoutContent } from '@astryxdesign/core/Layout';
import { StackItem } from '@astryxdesign/core/Stack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { useTranslation } from 'react-i18next';
import { panelConfig } from '../panels';
import type { PanelId } from '../panels';
import { row } from '../shared/row.stylex';
import { styles } from './index.stylex';

export function SettingsPanelBody({ panel }: { panel: PanelId }) {
  const Panel = panelConfig(panel).component;
  return <Panel />;
}

export function SettingsPanelHeading({ panel }: { panel: PanelId }) {
  const { t } = useTranslation();
  const config = panelConfig(panel);
  return (
    <VStack gap={0.5}>
      <Heading level={2}>{t(config.label)}</Heading>
      <Text type="supporting" color="secondary">
        {t(config.description)}
      </Text>
    </VStack>
  );
}

export function SettingsContentPane({
  panel,
  onClose,
}: {
  panel: PanelId;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <LayoutContent isScrollable padding={4}>
      <HStack width="100%" justify="end" xstyle={styles.closeAnchor}>
        <HStack xstyle={styles.closeBacking}>
          <IconButton
            label={t('common.close')}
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

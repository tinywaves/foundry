// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import type { ReactElement } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Divider } from '@astryxdesign/core/Divider';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';

export function SettingsCard({
  title,
  children,
}: {
  title?: string;
  children: ReactElement<{ title: string }> | Array<ReactElement<{ title: string }>>;
}) {
  const rows = Array.isArray(children) ? children : [children];
  return (
    <VStack gap={1.5}>
      {title != null && (
        <Text type="supporting" weight="semibold" color="secondary">
          {title}
        </Text>
      )}
      <Card padding={0} width="100%" variant="muted">
        <VStack as="ul" role="list" gap={0}>
          {rows.map((row, index) => (
            <VStack key={row.props.title} as="li" gap={0}>
              {index > 0 && <Divider variant="subtle" />}
              {row}
            </VStack>
          ))}
        </VStack>
      </Card>
    </VStack>
  );
}

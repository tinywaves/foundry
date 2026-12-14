// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import type { ReactNode } from 'react';
import { Icon } from '@astryxdesign/core/Icon';
import type { IconType } from '@astryxdesign/core/Icon';
import { Stack, StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { row } from './row.stylex';

export function SettingsRow({
  title,
  description,
  icon,
  control,
  detail,
}: {
  title: string;
  description?: ReactNode;
  icon?: IconType;
  control?: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <VStack padding={4} gap={2}>
      <Stack xstyle={row.line} data-settings-line>
        <StackItem size="fill">
          <HStack gap={2} align="start">
            {icon && (
              <VStack paddingBlockStart={0.5}>
                <Icon icon={icon} size="sm" color="secondary" />
              </VStack>
            )}
            <VStack gap={0.5} xstyle={row.textColumn}>
              <Text type="label">{title}</Text>
              {description != null && (
                <Text type="supporting" color="secondary">
                  {description}
                </Text>
              )}
            </VStack>
          </HStack>
        </StackItem>
        {control != null && (
          <VStack data-settings-control xstyle={row.control}>
            {control}
          </VStack>
        )}
      </Stack>
      {detail}
    </VStack>
  );
}

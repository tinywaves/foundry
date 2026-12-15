// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import type { ReactNode } from 'react';
import { Icon } from '@astryxdesign/core/Icon';
import type { IconType } from '@astryxdesign/core/Icon';
import { Stack, StackItem } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { useTranslation } from 'react-i18next';
import type { MessageKey } from '../../../app/i18n';
import { row } from './row.stylex';

export function SettingsRow({
  title,
  description,
  icon,
  control,
  detail,
}: {
  title: MessageKey;
  description?: MessageKey;
  icon?: IconType;
  control?: ReactNode;
  detail?: ReactNode;
}) {
  const { t } = useTranslation();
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
              <Text type="label">{t(title)}</Text>
              {description != null && (
                <Text type="supporting" color="secondary">
                  {t(description)}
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

// Copyright (c) Meta Platforms, Inc. and affiliates.
// Adapted from the Astryx settings-dialog template.

import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { Grid } from '@astryxdesign/core/Grid';
import { Icon } from '@astryxdesign/core/Icon';
import type { IconType } from '@astryxdesign/core/Icon';
import { SelectableCard } from '@astryxdesign/core/SelectableCard';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { StackItem } from '@astryxdesign/core/Stack';
import { SunIcon, MoonIcon, ComputerDesktopIcon as DesktopIcon } from '@heroicons/react/24/outline';
import * as stylex from '@stylexjs/stylex';

const preview = stylex.create({
  bar: {
    height: 4,
    width: '50%',
    borderRadius: 999,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  barWide: {
    width: '66%',
  },
  clip: {
    overflow: 'hidden',
    borderRadius: 'var(--radius-element)',
  },
  mutedSurface: {
    backgroundColor: 'var(--color-background-muted)',
  },
  contentSurface: {
    backgroundColor: 'var(--color-background-surface)',
  },
  inert: {
    pointerEvents: 'none',
  },
});
function ThemePreviewCanvas({ mode }: { mode: 'light' | 'dark' }) {
  const canvas = (
    <VStack padding={2} gap={1.5} height="100%" xstyle={preview.mutedSurface}>
      <VStack gap={1} align="center">
        <VStack xstyle={[preview.bar, preview.barWide]} />
        <VStack xstyle={preview.bar} />
      </VStack>
      <StackItem size="fill">
        <VStack
          padding={2}
          gap={1}
          justify="center"
          height="100%"
          xstyle={preview.contentSurface}
        >
          {[0, 1, 2].map((row) => (
            <VStack key={row} xstyle={preview.bar} />
          ))}
        </VStack>
      </StackItem>
    </VStack>
  );
  return (
    <Theme theme={neutralTheme} mode={mode}>
      {canvas}
    </Theme>
  );
}
function ThemePreviewMock({ scheme }: { scheme: 'light' | 'dark' | 'system' }) {
  return (
    <AspectRatio ratio={3 / 2} xstyle={preview.inert}>
      <VStack aria-hidden="true" height="100%" xstyle={preview.clip}>
        {scheme === 'system'
          ? (
              <HStack gap={0} height="100%">
                <StackItem size="fill">
                  <ThemePreviewCanvas mode="light" />
                </StackItem>
                <StackItem size="fill">
                  <ThemePreviewCanvas mode="dark" />
                </StackItem>
              </HStack>
            )
          : (
              <ThemePreviewCanvas mode={scheme} />
            )}
      </VStack>
    </AspectRatio>
  );
}
const THEME_CHOICES: Array<{
  value: string;
  label: string;
  scheme: 'light' | 'dark' | 'system';
  icon: IconType;
}> = [
  { value: 'light', label: 'Light', scheme: 'light', icon: SunIcon },
  { value: 'dark', label: 'Dark', scheme: 'dark', icon: MoonIcon },
  {
    value: 'system',
    label: 'System',
    scheme: 'system',
    icon: DesktopIcon,
  },
];
export function ThemeChoiceCards({
  value,
  onChange,
  isDisabled,
}: {
  value: string;
  onChange: (value: string) => void;
  isDisabled: boolean;
}) {
  return (
    <Grid
      role="radiogroup"
      aria-label="Color theme"
      columns={{ minWidth: 96, max: 3 }}
      gap={2}
      maxWidth={480}
    >
      {THEME_CHOICES.map((choice) => {
        const isSelected = choice.value === value;
        return (
          <SelectableCard
            key={choice.value}
            label={choice.label}
            isSelected={isSelected}
            isDisabled={isDisabled}
            padding={2}
            onChange={() => {
              if (!isSelected) {
                onChange(choice.value);
              }
            }}
          >
            <VStack gap={1.5}>
              <ThemePreviewMock scheme={choice.scheme} />
              <HStack gap={1} align="center" justify="center">
                <Icon icon={choice.icon} size="sm" color="secondary" />
                <Text
                  type="supporting"
                  weight={isSelected ? 'semibold' : undefined}
                >
                  {choice.label}
                </Text>
              </HStack>
            </VStack>
          </SelectableCard>
        );
      })}
    </Grid>
  );
}

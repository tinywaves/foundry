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
import { useTranslation } from 'react-i18next';

const compact = '@container settings-panel (max-width: 400px)';
const preview = stylex.create({
  card: {
    minWidth: 0,
    padding: { default: null, [compact]: 'var(--spacing-1)' },
  },
  icon: {
    display: { 'default': null, '@container settings-panel (max-width: 300px)': 'none' },
  },
  canvas: {
    padding: { default: null, [compact]: 'var(--spacing-1)' },
  },
  bar: {
    height: { default: 4, [compact]: 2 },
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
    rowGap: { default: 'var(--spacing-1-5)', [compact]: 'var(--spacing-1)' },
    backgroundColor: 'var(--color-background-muted)',
  },
  contentSurface: {
    rowGap: { default: 'var(--spacing-1)', [compact]: 'var(--spacing-0-5)' },
    backgroundColor: 'var(--color-background-surface)',
  },
  inert: {
    pointerEvents: 'none',
  },
});
function ThemePreviewCanvas({ mode }: { mode: 'light' | 'dark' }) {
  const canvas = (
    <VStack padding={2} height="100%" xstyle={[preview.mutedSurface, preview.canvas]}>
      <VStack gap={1} align="center">
        <VStack xstyle={[preview.bar, preview.barWide]} />
        <VStack xstyle={preview.bar} />
      </VStack>
      <StackItem size="fill">
        <VStack
          padding={2}
          justify="center"
          height="100%"
          xstyle={[preview.contentSurface, preview.canvas]}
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
  value: 'light' | 'dark' | 'system';
  icon: IconType;
}> = [
  { value: 'light', icon: SunIcon },
  { value: 'dark', icon: MoonIcon },
  { value: 'system', icon: DesktopIcon },
];
export function ThemeChoiceCards({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Grid
      role="radiogroup"
      aria-label={t('settings.appearance.theme.label')}
      columns={3}
      gap={2}
      maxWidth={480}
    >
      {THEME_CHOICES.map((choice) => {
        const isSelected = choice.value === value;
        const label = t(
          choice.value === 'system'
            ? 'common.system'
            : `settings.appearance.theme.${choice.value}`,
        );
        return (
          <SelectableCard
            key={choice.value}
            label={label}
            isSelected={isSelected}
            xstyle={preview.card}
            padding={2}
            onChange={() => {
              if (!isSelected) {
                onChange(choice.value);
              }
            }}
          >
            <VStack gap={1.5}>
              <ThemePreviewMock scheme={choice.value} />
              <HStack gap={1} align="center" justify="center">
                <Icon icon={choice.icon} size="sm" color="secondary" xstyle={preview.icon} />
                <Text
                  type="supporting"
                  weight={isSelected ? 'semibold' : undefined}
                >
                  {label}
                </Text>
              </HStack>
            </VStack>
          </SelectableCard>
        );
      })}
    </Grid>
  );
}

import { Avatar } from '@astryxdesign/core/Avatar';
import type { ProviderSummary } from '@foundry/contracts';
import * as stylex from '@stylexjs/stylex';
import { useState } from 'react';

const styles = stylex.create({
  icon: {
    width: 36,
    height: 36,
    boxSizing: 'border-box',
    padding: 'var(--spacing-1)',
    borderRadius: 'var(--radius-element)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    backgroundColor: 'light-dark(var(--color-background-card), var(--color-background-inverted))',
    objectFit: 'contain',
  },
});

export function ProviderIcon({ icon, name }: Pick<ProviderSummary, 'icon' | 'name'>) {
  const [failedIcon, setFailedIcon] = useState<string>();
  return icon && icon !== failedIcon
    ? <img {...stylex.props(styles.icon)} src={icon} alt="" onError={() => setFailedIcon(icon)} />
    : <Avatar name={name} shape="rounded" tooltip={false} aria-hidden />;
}

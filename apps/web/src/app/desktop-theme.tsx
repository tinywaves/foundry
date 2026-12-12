import { useEffect } from 'react';
import { useTheme } from '@astryxdesign/core/theme';

export function DesktopTheme({ isSystem }: { isSystem: boolean }) {
  const { mode } = useTheme();
  useEffect(
    () => {
      (globalThis as Window & typeof globalThis).foundryDesktop?.setTheme(mode, isSystem);
    },
    [mode, isSystem],
  );
  return null;
}

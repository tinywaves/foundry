import { useLayoutEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { colorTheme } from '@foundry/contracts';
import { saveSetting, useSettings } from '../data/settings';
import { ThemeContext } from './use-theme';
import type { Theme } from './use-theme';

function initialTheme(): Theme {
  const scheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content;
  return scheme === 'dark' || scheme === 'light' ? scheme : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const saved = useSettings().data?.[colorTheme] ?? initialTheme();
  const { mutate, variables, isPending } = useMutation({
    scope: { id: colorTheme },
    mutationFn: (value: Theme) => saveSetting({ key: colorTheme, value }),
  });
  // Preview the latest choice while writes run in order. The cache stays authoritative.
  const theme = isPending ? variables : saved;

  useLayoutEffect(() => {
    const root = document.documentElement;
    const system = matchMedia('(prefers-color-scheme: dark)');
    function apply() {
      const mode = theme === 'system' ? (system.matches ? 'dark' : 'light') : theme;
      root.classList.remove('light', 'dark');
      root.classList.add(mode);
    }
    apply();
    if (theme === 'system') {
      system.addEventListener('change', apply);
    }
    return () => {
      system.removeEventListener('change', apply);
      root.classList.remove('light', 'dark');
    };
  }, [theme]);

  const value = useMemo(() => ({
    theme,
    setTheme(next: Theme, onError: () => void) {
      if (next !== theme) {
        mutate(next, { onError });
      }
    },
    isSaving: isPending,
  }), [theme, mutate, isPending]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

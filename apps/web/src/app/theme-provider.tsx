import { useEffect, useLayoutEffect, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { colorTheme } from '@foundry/contracts';
import { ThemeContext } from '#hooks/use-theme';
import type { Theme } from '#hooks/use-theme';
import { saveSetting, useSettings } from './settings';

function initialTheme(): Theme {
  const scheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content;
  return scheme === 'dark' || scheme === 'light' ? scheme : 'system';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const saved = useSettings().data?.[colorTheme] ?? initialTheme();
  const { mutate, variables, isPending, isError, reset } = useMutation({
    scope: { id: colorTheme },
    mutationFn: (value: Theme) => saveSetting({ key: colorTheme, value }),
  });
  // Preview the latest choice while writes run in order. The cache stays authoritative.
  const theme = isPending ? variables : saved;

  useEffect(() => {
    // A reconnect can confirm a write whose response never reached this window.
    if (isError && saved === variables) {
      reset();
    }
  }, [isError, saved, variables, reset]);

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
    setTheme(next: Theme) {
      if (next !== theme) {
        mutate(next);
      }
    },
    isSaving: isPending,
    isError,
  }), [theme, mutate, isPending, isError]);
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

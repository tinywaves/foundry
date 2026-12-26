import { createContext, use } from 'react';
import type { colorTheme, definitions } from '@foundry/contracts';

export type Theme = typeof definitions[typeof colorTheme]['choices'][number];

export const ThemeContext = createContext<{
  theme: Theme;
  setTheme: (theme: Theme, onError: () => void) => void;
  isSaving: boolean;
} | null>(null);
ThemeContext.displayName = 'ThemeContext';

export function useTheme() {
  const context = use(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider.');
  }
  return context;
}

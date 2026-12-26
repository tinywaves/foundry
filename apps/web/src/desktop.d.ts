interface Window {
  readonly foundryDesktop?: {
    isMac: boolean;
    updates?: import('../../desktop-updates').DesktopUpdates;
    getPreferredLanguages: () => Promise<string[]>;
    onOpenSettings?: (listener: () => void) => () => void;
    setMenuLocale?: (locale: import('./app/i18n/types').Locale) => void;
    setSettingsShortcutEnabled?: (isEnabled: boolean) => void;
  };
}

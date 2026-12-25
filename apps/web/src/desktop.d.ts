interface Window {
  readonly foundryDesktop?: {
    isMac: boolean;
    getPreferredLanguages: () => Promise<string[]>;
    onOpenSettings?: (listener: () => void) => () => void;
    setSettingsShortcutEnabled?: (isEnabled: boolean) => void;
  };
}

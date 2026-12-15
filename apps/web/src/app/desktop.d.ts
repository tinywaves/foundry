interface Window {
  readonly foundryDesktop?: {
    isMac: boolean;
    getPreferredLanguages: () => Promise<string[]>;
    setTheme: (mode: 'light' | 'dark', isSystem: boolean) => void;
  };
}

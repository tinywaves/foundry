interface Window {
  readonly foundryDesktop?: {
    isMac: boolean;
    setTheme: (mode: 'light' | 'dark', isSystem: boolean) => void;
  };
}

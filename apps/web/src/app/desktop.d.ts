interface Window {
  readonly foundryDesktop?: {
    setTheme: (mode: 'light' | 'dark', isSystem: boolean) => void;
  };
}

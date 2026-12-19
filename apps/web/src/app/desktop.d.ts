interface Window {
  readonly foundryDesktop?: {
    isMac: boolean;
    getPreferredLanguages: () => Promise<string[]>;
  };
}

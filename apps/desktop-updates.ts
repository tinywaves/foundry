export interface Installer {
  version: string;
  size: number;
}

export type UpdateState =
  | { status: 'idle' }
  | (Installer & { status: 'available'; canInstall: boolean })
  | (Installer & { status: 'updating'; received: number; canCancel: boolean });

export interface DesktopUpdates {
  subscribe: (listener: (state: UpdateState) => void) => () => void;
  configure: (shouldIncludeBeta: boolean, shouldUseProxy: boolean) => void;
  install: (version: string) => void;
  cancel: () => void;
  openNotes: (version: string) => void;
}

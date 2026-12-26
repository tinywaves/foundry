import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopUpdates, UpdateState } from '../../desktop-updates';
import type { MenuLocale } from './menu/labels';

// eslint-disable-next-line n/prefer-global/process -- Sandboxed preloads cannot import node:process.
const isMac = process.platform === 'darwin';
if (isMac) {
  document.addEventListener(
    'readystatechange',
    () => {
      document.documentElement.dataset.titlebar = 'hidden';
    },
    { once: true },
  );
}

function onOpenSettings(listener: () => void) {
  const open = () => listener();
  ipcRenderer.on('foundry:open-settings', open);
  return () => {
    ipcRenderer.off('foundry:open-settings', open);
  };
}

contextBridge.exposeInMainWorld('foundryDesktop', {
  isMac,
  getPreferredLanguages: () => ipcRenderer.invoke('foundry:preferred-languages'),
  setMenuLocale: (locale: MenuLocale) => ipcRenderer.send('foundry:menu-locale', locale),
  updates: {
    subscribe(listener) {
      const receive = (_event: Electron.IpcRendererEvent, state: UpdateState) => listener(state);
      ipcRenderer.on('foundry:update-state', receive);
      ipcRenderer.send('foundry:update', 'subscribe');
      return () => {
        ipcRenderer.off('foundry:update-state', receive);
      };
    },
    configure: (beta, proxy) => ipcRenderer.send('foundry:update', 'configure', beta, proxy),
    install: (target) => ipcRenderer.send('foundry:update', 'install', target),
    cancel: () => ipcRenderer.send('foundry:update', 'cancel'),
    openNotes: (target) => ipcRenderer.send('foundry:update', 'notes', target),
  } satisfies DesktopUpdates,
  ...(isMac && {
    onOpenSettings,
    setSettingsShortcutEnabled: (isEnabled: boolean) => ipcRenderer.send(
      'foundry:settings-shortcut',
      isEnabled,
    ),
  }),
});

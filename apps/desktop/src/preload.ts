import { contextBridge, ipcRenderer } from 'electron';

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
  ...(isMac && {
    onOpenSettings,
    setSettingsShortcutEnabled: (isEnabled: boolean) => ipcRenderer.send('foundry:settings-shortcut', isEnabled),
  }),
});

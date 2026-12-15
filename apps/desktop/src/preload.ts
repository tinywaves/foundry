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

contextBridge.exposeInMainWorld('foundryDesktop', {
  isMac,
  getPreferredLanguages: () => ipcRenderer.invoke('foundry:preferred-languages'),
  setTheme(mode: unknown, isSystem: unknown) {
    if (mode === 'light' || mode === 'dark') {
      ipcRenderer.send('foundry:set-theme', mode, isSystem === true);
    }
  },
});

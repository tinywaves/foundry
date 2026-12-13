import { contextBridge, ipcRenderer } from 'electron';

// eslint-disable-next-line n/prefer-global/process -- Sandboxed preloads cannot import node:process.
if (process.platform === 'darwin') {
  document.addEventListener(
    'readystatechange',
    () => {
      document.documentElement.dataset.titlebar = 'hidden';
    },
    { once: true },
  );
}

contextBridge.exposeInMainWorld('foundryDesktop', {
  setTheme(mode: unknown, isSystem: unknown) {
    if (mode === 'light' || mode === 'dark') {
      ipcRenderer.send('foundry:set-theme', mode, isSystem === true);
    }
  },
});

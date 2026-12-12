import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('foundryDesktop', {
  setTheme(mode: unknown, isSystem: unknown) {
    if (mode === 'light' || mode === 'dark') {
      ipcRenderer.send('foundry:set-theme', mode, isSystem === true);
    }
  },
});
